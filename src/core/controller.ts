import type {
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
        notice: 'Autocaravana offline há mais de 15s. Verifica o Menu de Ligação.'
      };
    }
    return null;
  }

  private isCriticalBattery(state: CamperState): boolean {
    return !state.electrical.victronCharger.shore220vConnected && state.electrical.totalSocPercent <= 12;
  }

  // ==================== SISTEMA ELÉTRICO ====================
  toggleBatteryMosfet(index: 0 | 1): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    this.adapter.applyPatch((prev) => {
      const nextBats = [...prev.electrical.batteries] as ElectricalState['batteries'];
      nextBats[index] = { ...nextBats[index], mosfetEnabled: !nextBats[index].mosfetEnabled };
      return {
        ...prev,
        electrical: { ...prev.electrical, batteries: nextBats }
      };
    });
    return { ok: true };
  }

  setVictronCharger(patch: Partial<ElectricalState['victronCharger']>): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        victronCharger: { ...prev.electrical.victronCharger, ...patch }
      }
    }));
    return { ok: true };
  }

  setRenogyDcDc(patch: Partial<ElectricalState['renogyDcDc']>): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        renogyDcDc: { ...prev.electrical.renogyDcDc, ...patch }
      }
    }));
    return { ok: true };
  }

  // ==================== SISTEMA DE FRIO (3× ALPICOOL) ====================
  setFrigorifico(patch: Partial<CoolingState['frigorifico']>): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      cooling: {
        ...prev.cooling,
        frigorifico: { ...prev.cooling.frigorifico, ...patch }
      }
    }));
    return { ok: true };
  }

  setArcaBebidas(patch: Partial<CoolingState['arcaBebidas']>): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    const current = this.adapter.getState();
    if (patch.power === true && this.isCriticalBattery(current)) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Ligar a Arca Bebidas reduz a autonomia do Frigorífico principal.'
      };
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      cooling: {
        ...prev.cooling,
        arcaBebidas: { ...prev.cooling.arcaBebidas, ...patch }
      }
    }));
    return { ok: true };
  }

  setArcaCongeladora(patch: Partial<CoolingState['arcaCongeladora']>): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      cooling: {
        ...prev.cooling,
        arcaCongeladora: { ...prev.cooling.arcaCongeladora, ...patch }
      }
    }));
    return { ok: true };
  }

  // ==================== SISTEMA DE AQUECIMENTO (VEVOR 8kW) ====================
  setVevorHeater(
    patch: Partial<HeatingState['vevorHeater']>,
    options?: { allowBatteryOverride?: boolean }
  ): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

    const current = this.adapter.getState();
    if (patch.power === true && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). A vela de incandescência do VEVOR 8kW consome ~110W no arranque.'
      };
    }

    this.adapter.applyPatch((prev) => ({
      ...prev,
      heating: {
        ...prev.heating,
        vevorHeater: { ...prev.heating.vevorHeater, ...patch }
      }
    }));
    return { ok: true };
  }

  // ==================== SISTEMA DE LOCALIZAÇÃO (PAJ GPS) ====================
  setGeofence(patch: { enabled?: boolean; radiusM?: 100 | 250 | 500; recenter?: boolean }): CommandResult {
    const err = this.ensureOnline();
    if (err) return err;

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
  }): void {
    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        altitudeM: Number((coords.altitudeM ?? prev.location.altitudeM).toFixed(1)),
        speedKmh: Math.round(coords.speedKmh ?? 0),
        headingDeg: Math.round(coords.headingDeg ?? prev.location.headingDeg),
        statusLabel: (coords.speedKmh ?? 0) > 3 ? 'Em Movimento' : 'Em Espera',
        lastFixAt: Date.now()
      }
    }));
  }

  saveCurrentStop(name: string): CommandResult {
    const clean = name.trim();
    if (!clean) return { ok: false, notice: 'Indica um nome para a paragem.' };

    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        savedStops: [
          {
            id: `stop-${Date.now()}`,
            name: clean,
            lat: prev.location.lat,
            lng: prev.location.lng,
            altitudeM: Math.round(prev.location.altitudeM),
            savedAt: Date.now()
          },
          ...prev.location.savedStops.slice(0, 9)
        ]
      }
    }));
    return { ok: true, notice: `Paragem "${clean}" guardada.` };
  }

  // ==================== MENU DE LIGAÇÃO (BLUETOOTH + PAJ + PERMISSÕES) ====================
  toggleBleDevice(deviceId: string): void {
    this.adapter.applyPatch((prev) => {
      const devices = prev.connectionsConfig.devices.map((d) =>
        d.id === deviceId ? { ...d, connected: !d.connected } : d
      );
      const isConn = (id: string) => devices.find((d) => d.id === id)?.connected ?? false;
      const bats = [...prev.electrical.batteries] as ElectricalState['batteries'];
      bats[0] = { ...bats[0], bleConnected: isConn('redodo-1') };
      bats[1] = { ...bats[1], bleConnected: isConn('redodo-2') };

      return {
        ...prev,
        electrical: {
          ...prev.electrical,
          batteries: bats,
          renogyDcDc: { ...prev.electrical.renogyDcDc, bleConnected: isConn('renogy-bt2') },
          victronCharger: { ...prev.electrical.victronCharger, bleConnected: isConn('victron-ip22') }
        },
        cooling: {
          frigorifico: { ...prev.cooling.frigorifico, bleConnected: isConn('alpicool-cr50x') },
          arcaBebidas: { ...prev.cooling.arcaBebidas, bleConnected: isConn('alpicool-p18') },
          arcaCongeladora: { ...prev.cooling.arcaCongeladora, bleConnected: isConn('alpicool-ge50') }
        },
        heating: {
          ...prev.heating,
          vevorHeater: { ...prev.heating.vevorHeater, bleConnected: isConn('vevor-8kw') }
        },
        connectionsConfig: {
          ...prev.connectionsConfig,
          devices
        }
      };
    });
  }

  setPajLogin(email: string, loggedIn: boolean): void {
    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: { ...prev.location, pajConnected: loggedIn },
      connectionsConfig: {
        ...prev.connectionsConfig,
        pajPortalEmail: email,
        pajPortalLoggedIn: loggedIn
      }
    }));
  }

  applyPajLiveSnapshot(data: {
    deviceName: string;
    deviceModel: string;
    lat: number;
    lng: number;
    speedKmh: number;
    altitudeM: number;
    headingDeg: number;
    trackerBatteryV?: number;
    lastFixAt: number;
    statusLabel: 'Em Espera' | 'Em Movimento';
    alarms: CamperState['location']['alarms'];
  }): void {
    const fixDate = new Date(data.lastFixAt);
    const timeStr = `${String(fixDate.getHours()).padStart(2, '0')}:${String(fixDate.getMinutes()).padStart(2, '0')}`;

    this.adapter.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        deviceName: data.deviceName,
        deviceModel: data.deviceModel,
        pajConnected: true,
        statusLabel: data.statusLabel,
        lat: Number(data.lat.toFixed(6)),
        lng: Number(data.lng.toFixed(6)),
        speedKmh: data.speedKmh,
        altitudeM: data.altitudeM,
        headingDeg: data.headingDeg,
        trackerBatteryV: data.trackerBatteryV ?? prev.location.trackerBatteryV,
        addressLine: `PAJ GPS Ao Vivo (${data.lat.toFixed(5)}, ${data.lng.toFixed(5)})`,
        postalCity: `Último sinal às ${timeStr}`,
        country: 'PAJ Portal API',
        parkedSinceLabel: data.statusLabel === 'Em Movimento' ? `Em viagem a ${data.speedKmh} km/h` : `Atualizado às ${timeStr}`,
        lastFixAt: data.lastFixAt,
        alarms: data.alarms.length > 0 ? data.alarms : prev.location.alarms
      }
    }));
  }

  setConnectionMode(mode: 'simulator' | 'ble_live'): void {
    this.adapter.applyPatch((prev) => ({
      ...prev,
      connection: { ...prev.connection, mode },
      connectionsConfig: { ...prev.connectionsConfig, mode }
    }));
  }

  // ==================== SIMULADOR DE CENÁRIOS ====================
  simulateCondition(
    preset:
      | 'normal'
      | 'solar_peak'
      | 'alternator_drive'
      | 'shore_220v'
      | 'night_drain'
      | 'low_battery'
      | 'imbalance'
      | 'geofence_breach'
      | 'toggle_offline'
  ): void {
    this.adapter.applyPatch((prev) => {
      switch (preset) {
        case 'solar_peak':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              renogyDcDc: { ...prev.electrical.renogyDcDc, solarPowerW: 390, alternatorActive: false, alternatorPowerW: 0 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: false }
            }
          };
        case 'alternator_drive':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              renogyDcDc: { ...prev.electrical.renogyDcDc, alternatorActive: true, alternatorPowerW: 580, solarPowerW: 120 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: false }
            },
            location: { ...prev.location, speedKmh: 84, statusLabel: 'Em Movimento' }
          };
        case 'shore_220v':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              renogyDcDc: { ...prev.electrical.renogyDcDc, alternatorActive: false, alternatorPowerW: 0 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: true }
            }
          };
        case 'night_drain':
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              renogyDcDc: { ...prev.electrical.renogyDcDc, solarPowerW: 0, alternatorActive: false, alternatorPowerW: 0 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: false }
            }
          };
        case 'low_battery': {
          const bats = [...prev.electrical.batteries] as ElectricalState['batteries'];
          bats[0] = { ...bats[0], socPercent: 10 };
          bats[1] = { ...bats[1], socPercent: 11 };
          return {
            ...prev,
            electrical: {
              ...prev.electrical,
              batteries: bats,
              renogyDcDc: { ...prev.electrical.renogyDcDc, solarPowerW: 0, alternatorActive: false, alternatorPowerW: 0 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: false }
            }
          };
        }
        case 'imbalance': {
          const bats = [...prev.electrical.batteries] as ElectricalState['batteries'];
          bats[0] = { ...bats[0], socPercent: 43 };
          bats[1] = { ...bats[1], socPercent: 96 };
          return {
            ...prev,
            electrical: { ...prev.electrical, batteries: bats }
          };
        }
        case 'geofence_breach':
          return {
            ...prev,
            location: {
              ...prev.location,
              lat: Number((prev.location.geofence.anchorLat + 0.005).toFixed(6)),
              lng: Number((prev.location.geofence.anchorLng + 0.004).toFixed(6)),
              speedKmh: 38,
              statusLabel: 'Em Movimento',
              geofence: { ...prev.location.geofence, enabled: true }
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
        case 'normal': {
          const bats = [...prev.electrical.batteries] as ElectricalState['batteries'];
          bats[0] = { ...bats[0], socPercent: 86, temperatureC: 18.4 };
          bats[1] = { ...bats[1], socPercent: 88, temperatureC: 18.6 };
          return {
            ...prev,
            connection: { ...prev.connection, status: 'connected', lastUpdatedAt: Date.now() },
            electrical: {
              ...prev.electrical,
              batteries: bats,
              renogyDcDc: { ...prev.electrical.renogyDcDc, solarPowerW: 240, alternatorActive: false, alternatorPowerW: 0 },
              victronCharger: { ...prev.electrical.victronCharger, shore220vConnected: false }
            },
            location: {
              ...prev.location,
              lat: prev.location.geofence.anchorLat,
              lng: prev.location.geofence.anchorLng,
              speedKmh: 0,
              statusLabel: 'Em Espera'
            }
          };
        }
      }
    });
  }
}
