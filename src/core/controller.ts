import type {
  CamperState,
  CommandResult,
  CoolingState,
  ElectricalState,
  HeatingState,
  StateStore
} from './types';

export class CamperController {
  private readonly store: StateStore;

  constructor(store: StateStore) {
    this.store = store;
  }

  getState(): CamperState {
    return this.store.getState();
  }

  subscribe(listener: (state: CamperState) => void): () => void {
    return this.store.subscribe(listener);
  }

  applyTelemetry(updater: (prev: CamperState) => CamperState): void {
    this.store.applyPatch(updater);
  }

  private isCriticalBattery(state: CamperState): boolean {
    const hasConnectedBat = state.electrical.batteries.some((b) => b.bleConnected && b.voltage > 0);
    return (
      hasConnectedBat &&
      !state.electrical.victronCharger.shore220vConnected &&
      state.electrical.totalSocPercent <= 12
    );
  }

  // ==================== SISTEMA ELÉTRICO ====================
  toggleBatteryMosfet(index: 0 | 1): CommandResult {
    this.store.applyPatch((prev) => {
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
    this.store.applyPatch((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        victronCharger: { ...prev.electrical.victronCharger, ...patch }
      }
    }));
    return { ok: true };
  }

  // ==================== SISTEMA DE FRIO (3× ALPICOOL) ====================
  setFrigorifico(patch: Partial<CoolingState['frigorifico']>): CommandResult {
    this.store.applyPatch((prev) => ({
      ...prev,
      cooling: {
        ...prev.cooling,
        frigorifico: { ...prev.cooling.frigorifico, ...patch }
      }
    }));
    return { ok: true };
  }

  setArcaBebidas(patch: Partial<CoolingState['arcaBebidas']>): CommandResult {
    const current = this.store.getState();
    if (patch.power === true && this.isCriticalBattery(current)) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). Ligar a Arca Bebidas reduz a autonomia do Frigorífico principal.'
      };
    }

    this.store.applyPatch((prev) => ({
      ...prev,
      cooling: {
        ...prev.cooling,
        arcaBebidas: { ...prev.cooling.arcaBebidas, ...patch }
      }
    }));
    return { ok: true };
  }

  setArcaCongeladora(patch: Partial<CoolingState['arcaCongeladora']>): CommandResult {
    this.store.applyPatch((prev) => ({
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
    const current = this.store.getState();
    if (patch.power === true && this.isCriticalBattery(current) && !options?.allowBatteryOverride) {
      return {
        ok: false,
        blockedReason: 'CRITICAL_BATTERY',
        notice: 'Bateria crítica (<= 12%). A vela de incandescência do VEVOR 8kW consome ~110W no arranque.'
      };
    }

    this.store.applyPatch((prev) => ({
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
    this.store.applyPatch((prev) => {
      const anchorLat =
        patch.recenter || patch.enabled === true ? prev.location.lat : prev.location.geofence.anchorLat;
      const anchorLng =
        patch.recenter || patch.enabled === true ? prev.location.lng : prev.location.geofence.anchorLng;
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
    this.store.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        hasFix: true,
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        altitudeM: Number((coords.altitudeM ?? prev.location.altitudeM).toFixed(1)),
        speedKmh: Math.round(coords.speedKmh ?? 0),
        headingDeg: Math.round(coords.headingDeg ?? prev.location.headingDeg),
        statusLabel: (coords.speedKmh ?? 0) > 3 ? 'Em Movimento' : 'Em Espera',
        addressLine: `GPS Dispositivo (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
        postalCity: 'Atualizado agora',
        lastFixAt: Date.now()
      }
    }));
  }

  saveCurrentStop(name: string): CommandResult {
    const clean = name.trim();
    if (!clean) return { ok: false, notice: 'Indica um nome para a paragem.' };
    const { lat, lng, altitudeM } = this.store.getState().location;
    if (lat === null || lng === null) {
      return { ok: false, notice: 'Sem sinal GPS disponível para guardar paragem.' };
    }

    this.store.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        savedStops: [
          {
            id: `stop-${Date.now()}`,
            name: clean,
            lat,
            lng,
            altitudeM: Math.round(altitudeM),
            savedAt: Date.now()
          },
          ...prev.location.savedStops.slice(0, 9)
        ]
      }
    }));
    return { ok: true, notice: `Paragem "${clean}" guardada.` };
  }

  // ==================== MENU DE LIGAÇÃO (BLUETOOTH + PAJ) ====================
  setBleDeviceConnected(deviceId: string, connected: boolean, rssi: number | null = null): void {
    this.store.applyPatch((prev) => {
      const devices = prev.connectionsConfig.devices.map((d) =>
        d.id === deviceId ? { ...d, connected, rssi: connected ? rssi : null } : d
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
    this.store.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        pajConnected: loggedIn,
        statusLabel: loggedIn ? prev.location.statusLabel : 'Desligado'
      },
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

    this.store.applyPatch((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        deviceName: data.deviceName,
        deviceModel: data.deviceModel,
        pajConnected: true,
        hasFix: true,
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
        parkedSinceLabel:
          data.statusLabel === 'Em Movimento' ? `Em viagem a ${data.speedKmh} km/h` : `Atualizado às ${timeStr}`,
        lastFixAt: data.lastFixAt,
        alarms: data.alarms
      }
    }));
  }
}
