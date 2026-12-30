import type {
  CamperScenarioId,
  CamperState,
  CommandResult,
  CoolingState,
  ElectricalState,
  HardwareAdapter,
  HeatingState
} from './types';

export class CamperController {
  private readonly adapter: HardwareAdapter;

  constructor(adapter: HardwareAdapter) {
    this.adapter = adapter;
  }

  getState(): CamperState {
    return this.adapter.getState();
  }

  subscribe(listener: (state: CamperState) => void): () => void {
    return this.adapter.subscribe(listener);
  }

  start(): void {
    this.adapter.start();
  }

  stop(): void {
    this.adapter.stop();
  }

  private ensureOnline(): CommandResult | null {
    const state = this.adapter.getState();
    const staleMs = Date.now() - state.connection.lastUpdatedAt;
    if (state.connection.status === 'offline' || staleMs > 15_000) {
      return {
        ok: false,
        blockedReason: 'OFFLINE',
        notice: 'Autocaravana offline há mais de 15s. Reconecta antes de enviar comandos.'
      };
    }
    return null;
  }

  private isCriticalBattery(state: CamperState): boolean {
    const { battery, shorePower } = state.electrical;
    if (shorePower.connected) return false;
    const minV = battery.chemistry === 'lifepo4' ? 12.1 : 11.8;
    return battery.socPercent <= 12 || battery.voltage <= minV;
  }

  /**
   * Controlo do Ar Condicionado com interlock térmico + verificação de bateria/inversor.
   */
  setAc(
    patch: Partial<CoolingState['ac']>,
    options?: { allowBatteryOverride?: boolean; autoEnableInverter?: boolean }
  ): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    const current = this.adapter.getState();
    const turningOn = patch.power === true && !current.cooling.ac.power;
    const nextPower = patch.power ?? current.cooling.ac.power;
    const nextMode = patch.mode ?? current.cooling.ac.mode;

    if (turningOn && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Ligar o Ar Condicionado pode danificar ou esgotar a bateria.'
      };
    }

    const needsInverter =
      nextPower &&
      current.cooling.ac.requiresInverterWhenOffGrid &&
      !current.electrical.shorePower.connected &&
      current.electrical.inverter.mode === 'off';

    if (needsInverter && !options?.autoEnableInverter) {
      return {
        ok: false,
        blockedReason: 'NEEDS_INVERTER',
        notice: 'O Ar Condicionado precisa do Inversor 230V ligado em modo off-grid.'
      };
    }

    let interlockNotice: string | undefined;
    const shouldDisableHeater = nextPower && nextMode === 'cool' && current.heating.heater.power;
    if (shouldDisableHeater) {
      interlockNotice = 'Interlock térmico: Aquecimento desligado automaticamente para evitar conflito com o AC.';
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      electrical: {
        ...prev.electrical,
        inverter:
          needsInverter && options?.autoEnableInverter
            ? { ...prev.electrical.inverter, mode: 'on' }
            : prev.electrical.inverter
      },
      cooling: {
        ...prev.cooling,
        ac: { ...prev.cooling.ac, ...patch }
      },
      heating: shouldDisableHeater
        ? {
            ...prev.heating,
            heater: { ...prev.heating.heater, power: false }
          }
        : prev.heating
    }));

    return { ok: true, notice: interlockNotice };
  }

  /**
   * Controlo do Aquecimento Estacionário com interlock térmico + proteção bateria para fonte elétrica.
   */
  setHeater(
    patch: Partial<HeatingState['heater']>,
    options?: { allowBatteryOverride?: boolean }
  ): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    const current = this.adapter.getState();
    const nextPower = patch.power ?? current.heating.heater.power;
    const nextSource = patch.source ?? current.heating.heater.source;
    const usesHeavyElectric = nextSource === 'electric' || nextSource === 'mix';

    if (nextPower && usesHeavyElectric && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Muda a fonte para Diesel/Gás ou confirma override manual.'
      };
    }

    let interlockNotice: string | undefined;
    const shouldDisableAc = nextPower && current.cooling.ac.power && current.cooling.ac.mode === 'cool';
    if (shouldDisableAc) {
      interlockNotice = 'Interlock térmico: Ar Condicionado desligado automaticamente ao ativar o Aquecimento.';
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      heating: {
        ...prev.heating,
        heater: { ...prev.heating.heater, ...patch }
      },
      cooling: shouldDisableAc
        ? {
            ...prev.cooling,
            ac: { ...prev.cooling.ac, power: false }
          }
        : prev.cooling
    }));

    return { ok: true, notice: interlockNotice };
  }

  setBoiler(
    patch: Partial<HeatingState['boiler']>,
    options?: { allowBatteryOverride?: boolean }
  ): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    const current = this.adapter.getState();
    const nextPower = patch.power ?? current.heating.boiler.power;
    if (nextPower && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Aquecimento de água elétrico bloqueado por segurança.'
      };
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      heating: {
        ...prev.heating,
        boiler: {
          ...prev.heating.boiler,
          ...patch,
          power: patch.mode === 'off' ? false : (patch.power ?? prev.heating.boiler.power)
        }
      }
    }));

    return { ok: true };
  }

  setFridge(patch: Partial<CoolingState['fridge']>): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      cooling: {
        ...prev.cooling,
        fridge: { ...prev.cooling.fridge, ...patch }
      }
    }));
    return { ok: true };
  }

  setRoofFan(patch: Partial<CoolingState['roofFan']>): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      cooling: {
        ...prev.cooling,
        roofFan: {
          ...prev.cooling.roofFan,
          ...patch,
          lidOpen: patch.power === true ? true : (patch.lidOpen ?? prev.cooling.roofFan.lidOpen)
        }
      }
    }));
    return { ok: true };
  }

  setInverterMode(
    mode: ElectricalState['inverter']['mode'],
    options?: { allowBatteryOverride?: boolean }
  ): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    const current = this.adapter.getState();
    if (mode !== 'off' && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Ativar o Inversor 230V requer confirmação explícita.'
      };
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      activeScenario: null,
      electrical: {
        ...prev.electrical,
        inverter: { ...prev.electrical.inverter, mode }
      },
      // Se desligar inversor em off-grid, desliga AC 230V
      cooling:
        mode === 'off' && !prev.electrical.shorePower.connected
          ? { ...prev.cooling, ac: { ...prev.cooling.ac, power: false } }
          : prev.cooling
    }));
    return { ok: true };
  }

  toggleRelay(relay: keyof ElectricalState['relays12v']): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        relays12v: {
          ...prev.electrical.relays12v,
          [relay]: !prev.electrical.relays12v[relay]
        }
      }
    }));
    return { ok: true };
  }

  applyScenario(scenario: CamperScenarioId): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    this.adapter.applyPatch((prev) => {
      switch (scenario) {
        case 'sleep':
          return {
            ...prev,
            activeScenario: 'sleep',
            electrical: {
              ...prev.electrical,
              inverter: { ...prev.electrical.inverter, mode: 'off' },
              relays12v: { ...prev.electrical.relays12v, cabinLights: false }
            },
            cooling: {
              ...prev.cooling,
              ac: { ...prev.cooling.ac, power: false, fanSpeed: 'silent' },
              fridge: { ...prev.cooling.fridge, power: true, mode: 'night' },
              roofFan: { ...prev.cooling.roofFan, power: true, speedPercent: 20 }
            },
            heating: {
              ...prev.heating,
              heater: { ...prev.heating.heater, power: true, source: 'diesel', mode: 'night', targetTempC: 19 }
            }
          };

        case 'offgrid_eco':
          return {
            ...prev,
            activeScenario: 'offgrid_eco',
            electrical: {
              ...prev.electrical,
              inverter: { ...prev.electrical.inverter, mode: 'off' }
            },
            cooling: {
              ...prev.cooling,
              ac: { ...prev.cooling.ac, power: false },
              fridge: { ...prev.cooling.fridge, power: true, mode: 'eco' }
            },
            heating: {
              ...prev.heating,
              heater: { ...prev.heating.heater, source: 'diesel', mode: 'eco' },
              boiler: { ...prev.heating.boiler, power: false, mode: 'off' }
            }
          };

        case 'shore_230v':
          return {
            ...prev,
            activeScenario: 'shore_230v',
            electrical: {
              ...prev.electrical,
              shorePower: { ...prev.electrical.shorePower, connected: true }
            },
            cooling: {
              ...prev.cooling,
              fridge: { ...prev.cooling.fridge, power: true, mode: 'normal' }
            },
            heating: {
              ...prev.heating,
              heater: { ...prev.heating.heater, source: 'electric', mode: 'comfort' },
              boiler: { ...prev.heating.boiler, power: true, mode: '60c' }
            }
          };

        case 'driving':
          return {
            ...prev,
            activeScenario: 'driving',
            electrical: {
              ...prev.electrical,
              shorePower: { ...prev.electrical.shorePower, connected: false },
              alternator: { active: true, powerW: 360 },
              inverter: { ...prev.electrical.inverter, mode: 'off' },
              relays12v: { ...prev.electrical.relays12v, waterPump: false }
            },
            cooling: {
              ...prev.cooling,
              ac: { ...prev.cooling.ac, power: false },
              roofFan: { ...prev.cooling.roofFan, power: false, lidOpen: false }
            },
            heating: {
              ...prev.heating,
              heater: { ...prev.heating.heater, power: false },
              boiler: { ...prev.heating.boiler, power: false, mode: 'off' }
            }
          };

        case 'away_pet':
          return {
            ...prev,
            activeScenario: 'away_pet',
            electrical: {
              ...prev.electrical,
              relays12v: { ...prev.electrical.relays12v, cabinLights: false }
            },
            cooling: {
              ...prev.cooling,
              fridge: { ...prev.cooling.fridge, power: true, mode: 'eco' },
              roofFan: { ...prev.cooling.roofFan, power: true, direction: 'out', speedPercent: 55, lidOpen: true }
            }
          };
      }
    });

    return { ok: true };
  }

  setGeofence(patch: { enabled?: boolean; radiusM?: 100 | 250 | 500; recenter?: boolean }): CommandResult {
    const offlineErr = this.ensureOnline();
    if (offlineErr) return offlineErr;

    this.adapter.applyPatch((prev) => {
      const anchorLat = patch.recenter || patch.enabled === true ? prev.location.lat : prev.location.geofence.anchorLat;
      const anchorLng = patch.recenter || patch.enabled === true ? prev.location.lng : prev.location.geofence.anchorLng;
      return {
        ...prev,
        location: {
          ...prev.location,
          geofence: {
            ...prev.location.geofence,
            enabled: patch.enabled ?? prev.location.geofence.enabled,
            radiusM: patch.radiusM ?? prev.location.geofence.radiusM,
            anchorLat,
            anchorLng
          }
        }
      };
    });
    return { ok: true };
  }

  updateLocationFromGps(coords: {
    lat: number;
    lng: number;
    altitudeM?: number;
    speedKmh?: number;
    headingDeg?: number;
    accuracyM?: number;
    placeName?: string;
  }): void {
    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        altitudeM: Math.round(coords.altitudeM ?? prev.location.altitudeM),
        speedKmh: Math.round(coords.speedKmh ?? 0),
        headingDeg: Math.round(coords.headingDeg ?? prev.location.headingDeg),
        accuracyM: Math.round(coords.accuracyM ?? 8),
        placeName: coords.placeName ?? 'Posição GPS Atual (Dispositivo)',
        isMoving: (coords.speedKmh ?? 0) > 3,
        source: 'device_gps',
        lastFixAt: Date.now()
      }
    }));
  }

  saveCurrentStop(name: string): CommandResult {
    const cleanName = name.trim();
    if (!cleanName) return { ok: false, notice: 'Indica um nome para a paragem.' };

    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        placeName: cleanName,
        savedStops: [
          {
            id: `stop-${Date.now()}`,
            name: cleanName,
            lat: prev.location.lat,
            lng: prev.location.lng,
            altitudeM: prev.location.altitudeM,
            savedAt: Date.now()
          },
          ...prev.location.savedStops.slice(0, 9)
        ]
      }
    }));
    return { ok: true, notice: `Paragem "${cleanName}" guardada.` };
  }

  /**
   * Utilitário para testes no Simulador (forçar bateria baixa, 230V, calor/frio, geofence, offline).
   */
  simulateCondition(
    preset:
      | 'normal'
      | 'low_battery'
      | 'extreme_heat'
      | 'frost'
      | 'toggle_shore'
      | 'toggle_offline'
      | 'geofence_breach'
  ): void {
    this.adapter.applyPatch((prev) => {
      switch (preset) {
        case 'low_battery':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              shorePower: { ...prev.electrical.shorePower, connected: false },
              solar: { ...prev.electrical.solar, powerW: 15 },
              battery: { ...prev.electrical.battery, socPercent: 10 }
            }
          };
        case 'extreme_heat':
          return {
            ...prev,
            environment: { ...prev.environment, outsideTempC: 38.5, cabinTempC: 31.2 },
            electrical: { ...prev.electrical, solar: { ...prev.electrical.solar, powerW: 340 } }
          };
        case 'frost':
          return {
            ...prev,
            environment: { ...prev.environment, outsideTempC: -2.5, cabinTempC: 3.4 },
            electrical: {
              ...prev.electrical,
              solar: { ...prev.electrical.solar, powerW: 40 },
              battery: { ...prev.electrical.battery, temperatureC: 1.5 }
            }
          };
        case 'toggle_shore':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              shorePower: {
                ...prev.electrical.shorePower,
                connected: !prev.electrical.shorePower.connected
              }
            }
          };
        case 'toggle_offline':
          return {
            ...prev,
            connection: {
              ...prev.connection,
              status: prev.connection.status === 'offline' ? 'connected' : 'offline',
              lastUpdatedAt: prev.connection.status === 'offline' ? Date.now() : Date.now() - 20_000
            }
          };
        case 'geofence_breach':
          return {
            ...prev,
            location: {
              ...prev.location,
              lat: Number((prev.location.geofence.anchorLat + 0.005).toFixed(6)),
              lng: Number((prev.location.geofence.anchorLng + 0.004).toFixed(6)),
              speedKmh: 34,
              isMoving: true,
              lastFixAt: Date.now(),
              geofence: {
                ...prev.location.geofence,
                enabled: true
              }
            }
          };
        case 'normal':
          return {
            ...prev,
            connection: { ...prev.connection, status: 'connected', lastUpdatedAt: Date.now() },
            environment: { cabinTempC: 22.0, outsideTempC: 25.0, cabinHumidityPercent: 48 },
            electrical: {
              ...prev.electrical,
              solar: { ...prev.electrical.solar, powerW: 240 },
              battery: { ...prev.electrical.battery, socPercent: 85, temperatureC: 20 }
            },
            location: {
              ...prev.location,
              lat: prev.location.geofence.anchorLat,
              lng: prev.location.geofence.anchorLng,
              speedKmh: 0,
              isMoving: false,
              lastFixAt: Date.now()
            }
          };
      }
    });
  }
}
