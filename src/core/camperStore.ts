import type { CamperState, StateStore, TelemetryAlert } from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function createInitialCamperState(): CamperState {
  return {
    environment: {
      cabinTempC: null,
      outsideTempC: null
    },
    electrical: {
      batteries: [
        {
          id: '12140BNNH19-A02320',
          name: 'Redodo LiFePO4 #1',
          socPercent: 0,
          voltage: 0,
          currentA: 0,
          powerW: 0,
          temperatureC: 0,
          capacityAh: 140,
          bleConnected: false,
          mosfetEnabled: true
        },
        {
          id: '12140BNNH19-A02383',
          name: 'Redodo LiFePO4 #2',
          socPercent: 0,
          voltage: 0,
          currentA: 0,
          powerW: 0,
          temperatureC: 0,
          capacityAh: 140,
          bleConnected: false,
          mosfetEnabled: true
        }
      ],
      totalSocPercent: 0,
      totalCapacityAh: 280,
      bankVoltage: 0,
      netPowerW: 0,
      netCurrentA: 0,
      totalLoadW: 0,
      estimatedMinutesLeft: -1,
      renogyDcDc: {
        bleConnected: false,
        solarPowerW: 0,
        solarVoltageV: 0,
        solarCurrentA: 0,
        solarStage: 'off',
        alternatorActive: false,
        alternatorPowerW: 0,
        alternatorCurrentA: 0,
        starterBatteryV: 0
      },
      solarArray: {
        panelModel: 'Enjoy Solar ES150-12M10',
        panelCount: 3,
        ratedPanelW: 150,
        totalRatedW: 450,
        vmpV: 22.51,
        impA: 6.66
      },
      victronCharger: {
        bleConnected: false,
        shore220vConnected: false,
        powerW: 0,
        currentA: 0,
        stage: 'off',
        profile: 'li-ion',
        nightMode: false
      }
    },
    cooling: {
      frigorifico: {
        displayName: 'Frigorífico',
        model: 'Alpicool CR50-X',
        bleConnected: false,
        power: false,
        mode: 'eco',
        batteryProtect: 'M',
        fridgeTempC: null,
        fridgeTargetC: 4,
        freezerTempC: null,
        freezerTargetC: -15,
        powerW: 0
      },
      arcaBebidas: {
        displayName: 'Arca Bebidas',
        model: 'Alpicool P18 (18L)',
        bleConnected: false,
        power: false,
        mode: 'eco',
        batteryProtect: 'M',
        currentTempC: null,
        targetTempC: 5,
        powerW: 0
      },
      arcaCongeladora: {
        displayName: 'Arca Congeladora',
        model: 'Alpicool GE50 (45L)',
        bleConnected: false,
        power: false,
        mode: 'eco',
        batteryProtect: 'M',
        currentTempC: null,
        targetTempC: -18,
        powerW: 0
      }
    },
    heating: {
      vevorHeater: {
        displayName: 'Aquecedor VEVOR 8kW',
        model: 'VEVOR Diesel 12V 8 kW',
        bleConnected: false,
        power: false,
        controlMode: 'thermostat',
        targetTempC: 21,
        powerLevel: 3,
        fuelRateLh: 0,
        cabinTempC: null,
        chamberTempC: null,
        altitudeMode: false,
        electricalPowerW: 0
      },
      frostProtectionActive: false
    },
    location: {
      deviceName: 'Autocaravana CamperTwins',
      deviceModel: 'PAJ Vehicle Finder 4G 2.0',
      pajConnected: false,
      hasFix: false,
      statusLabel: 'Desligado',
      trackerBatteryV: 0,
      lat: null,
      lng: null,
      altitudeM: 0,
      speedKmh: 0,
      headingDeg: 0,
      addressLine: 'Sem ligação PAJ Portal',
      postalCity: 'Inicia sessão no Menu de Ligação',
      country: '',
      parkedSinceLabel: 'A aguardar sinal GPS...',
      lastFixAt: 0,
      geofence: {
        enabled: false,
        radiusM: 250,
        anchorLat: null,
        anchorLng: null,
        distanceFromAnchorM: 0,
        breached: false
      },
      alarms: [],
      savedStops: []
    },
    connectionsConfig: {
      blePermissionsGranted: true,
      locationPermissionGranted: true,
      installApkPermissionGranted: true,
      pajPortalEmail: '',
      pajPortalLoggedIn: false,
      devices: [
        {
          id: 'redodo-1',
          name: 'Redodo 140Ah #1 (A02320)',
          brand: 'Redodo',
          category: 'electrical',
          bleId: '12140BNNH19-A02320',
          connected: false,
          rssi: null
        },
        {
          id: 'redodo-2',
          name: 'Redodo 140Ah #2 (A02383)',
          brand: 'Redodo',
          category: 'electrical',
          bleId: '12140BNNH19-A02383',
          connected: false,
          rssi: null
        },
        {
          id: 'renogy-bt2',
          name: 'Renogy DC-DC 50A MPPT',
          brand: 'Renogy BT-2',
          category: 'electrical',
          bleId: 'BT-TH-RENOGY50A',
          connected: false,
          rssi: null
        },
        {
          id: 'victron-ip22',
          name: 'Blue Smart IP22 12V 30A',
          brand: 'Victron Energy',
          category: 'electrical',
          bleId: 'VICTRON-IP22-30A',
          connected: false,
          rssi: null
        },
        {
          id: 'alpicool-cr50x',
          name: 'Frigorífico (CR50-X)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-CR50X-HYMER',
          connected: false,
          rssi: null
        },
        {
          id: 'alpicool-p18',
          name: 'Arca Bebidas (P18 18L)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-P18-BEBIDAS',
          connected: false,
          rssi: null
        },
        {
          id: 'alpicool-ge50',
          name: 'Arca Congeladora (GE50 45L)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-GE50-CONG',
          connected: false,
          rssi: null
        },
        {
          id: 'vevor-8kw',
          name: 'Aquecedor VEVOR 8kW',
          brand: 'VEVOR Diesel',
          category: 'heating',
          bleId: 'VEVOR-DIESEL-8KW',
          connected: false,
          rssi: null
        }
      ]
    },
    alerts: []
  };
}

export function computeDerivedTelemetry(state: CamperState, now = Date.now()): CamperState {
  const { electrical, cooling, heating, environment, location } = state;
  const [b1, b2] = electrical.batteries;

  const connectedBats = [b1, b2].filter((b) => b.bleConnected && b.voltage > 0);
  const totalSocPercent =
    connectedBats.length > 0
      ? round1(connectedBats.reduce((acc, b) => acc + b.socPercent, 0) / connectedBats.length)
      : 0;
  const bankVoltage =
    connectedBats.length > 0
      ? round1(connectedBats.reduce((acc, b) => acc + b.voltage, 0) / connectedBats.length)
      : location.trackerBatteryV > 0
        ? location.trackerBatteryV
        : 0;

  // Consumo estimado das cargas ativas
  const frigW = cooling.frigorifico.power ? (cooling.frigorifico.mode === 'max' ? 56 : 40) : 0;
  const bebidasW = cooling.arcaBebidas.power ? (cooling.arcaBebidas.mode === 'max' ? 42 : 26) : 0;
  const congeladoraW = cooling.arcaCongeladora.power ? (cooling.arcaCongeladora.mode === 'max' ? 58 : 42) : 0;

  const vevorLevel = clamp(heating.vevorHeater.powerLevel, 1, 10);
  const vevorFuelRate = heating.vevorHeater.power
    ? Number((0.16 + ((vevorLevel - 1) / 9) * (0.62 - 0.16)).toFixed(2))
    : 0;
  const vevorElecW = heating.vevorHeater.power ? Math.round(14 + vevorLevel * 3.2) : 0;

  const totalLoadW = frigW + bebidasW + congeladoraW + vevorElecW;

  // Se as baterias Redodo reportarem corrente real, usa a soma real; caso contrário calcula geração - cargas
  const hasRealBatteryPower = connectedBats.some((b) => b.powerW !== 0 || b.currentA !== 0);
  const totalGenerationW =
    electrical.renogyDcDc.solarPowerW +
    (electrical.renogyDcDc.alternatorActive ? electrical.renogyDcDc.alternatorPowerW : 0) +
    (electrical.victronCharger.shore220vConnected ? electrical.victronCharger.powerW : 0);

  const netPowerW = hasRealBatteryPower
    ? Math.round(connectedBats.reduce((acc, b) => acc + b.powerW, 0))
    : Math.round(totalGenerationW - totalLoadW);

  const netCurrentA = hasRealBatteryPower
    ? round1(connectedBats.reduce((acc, b) => acc + b.currentA, 0))
    : bankVoltage > 0
      ? round1(netPowerW / bankVoltage)
      : 0;

  const usableWh = (totalSocPercent / 100) * electrical.totalCapacityAh * 12.8;
  const estimatedMinutesLeft =
    connectedBats.length > 0 && netPowerW < -5
      ? Math.max(5, Math.round((usableWh / Math.abs(netPowerW)) * 60))
      : -1;

  // Alertas reais (só disparam quando há leituras reais)
  const alerts: TelemetryAlert[] = [];

  if (connectedBats.length > 0 && totalSocPercent <= 12 && !electrical.victronCharger.shore220vConnected) {
    alerts.push({
      id: 'crit-bat',
      severity: 'critical',
      code: 'CRITICAL_BATTERY',
      title: 'Baterias Redodo em nível crítico',
      message: `Média do banco em ${Math.round(totalSocPercent)}%. Poupa cargas para proteger as células LiFePO4.`,
      timestamp: now
    });
  } else if (connectedBats.length > 0 && totalSocPercent <= 20 && !electrical.victronCharger.shore220vConnected) {
    alerts.push({
      id: 'low-bat',
      severity: 'warning',
      code: 'LOW_BATTERY',
      title: 'Baterias Redodo baixas',
      message: `Média do banco em ${Math.round(totalSocPercent)}%. Liga a 220V (Victron) ou coloca arcas em modo ECO.`,
      timestamp: now
    });
  }

  if (b1.bleConnected && b2.bleConnected && Math.abs(b1.socPercent - b2.socPercent) >= 15) {
    alerts.push({
      id: 'imbalance',
      severity: 'warning',
      code: 'BATTERY_IMBALANCE',
      title: 'Desequilíbrio entre as 2 Baterias Redodo',
      message: `Redodo #1 (${Math.round(b1.socPercent)}%) vs Redodo #2 (${Math.round(b2.socPercent)}%).`,
      timestamp: now
    });
  }

  const coldBat = connectedBats.find((b) => b.temperatureC <= 2);
  if (coldBat) {
    alerts.push({
      id: 'cold-bat',
      severity: 'warning',
      code: 'COLD_BATTERY_CHARGE',
      title: 'Proteção de carga a frio (Redodo LiFePO4)',
      message: `${coldBat.name} a ${coldBat.temperatureC.toFixed(1)}°C.`,
      timestamp: now
    });
  }

  const frostProtectionActive =
    (environment.cabinTempC !== null && environment.cabinTempC <= 4) ||
    (environment.outsideTempC !== null && environment.outsideTempC <= 2);
  if (frostProtectionActive) {
    alerts.push({
      id: 'frost',
      severity: 'warning',
      code: 'FROST_RISK',
      title: 'Alerta Anti-Gelo',
      message: 'Temperatura próxima de 0°C. Considera ligar o Aquecedor VEVOR 8kW.',
      timestamp: now
    });
  }

  let distanceFromAnchorM = 0;
  let geofenceBreached = false;
  if (
    location.hasFix &&
    location.lat !== null &&
    location.lng !== null &&
    location.geofence.anchorLat !== null &&
    location.geofence.anchorLng !== null
  ) {
    distanceFromAnchorM = distanceMeters(
      location.lat,
      location.lng,
      location.geofence.anchorLat,
      location.geofence.anchorLng
    );
    geofenceBreached = location.geofence.enabled && distanceFromAnchorM > location.geofence.radiusM;
    if (geofenceBreached) {
      alerts.push({
        id: 'geofence-breach',
        severity: 'critical',
        code: 'GEOFENCE_BREACH',
        title: 'Alarme PAJ — Movimento fora do perímetro',
        message: `Autocaravana deslocou-se ${distanceFromAnchorM}m (limite ${location.geofence.radiusM}m).`,
        timestamp: now
      });
    }
  }

  return {
    ...state,
    electrical: {
      ...electrical,
      totalSocPercent,
      bankVoltage,
      netPowerW,
      netCurrentA,
      totalLoadW,
      estimatedMinutesLeft
    },
    cooling: {
      frigorifico: { ...cooling.frigorifico, powerW: frigW },
      arcaBebidas: { ...cooling.arcaBebidas, powerW: bebidasW },
      arcaCongeladora: { ...cooling.arcaCongeladora, powerW: congeladoraW }
    },
    heating: {
      ...heating,
      vevorHeater: {
        ...heating.vevorHeater,
        fuelRateLh: vevorFuelRate,
        electricalPowerW: vevorElecW
      },
      frostProtectionActive
    },
    location: {
      ...location,
      geofence: {
        ...location.geofence,
        distanceFromAnchorM,
        breached: geofenceBreached
      }
    },
    alerts
  };
}

export class CamperStore implements StateStore {
  private state: CamperState;
  private listeners = new Set<(state: CamperState) => void>();

  constructor(initialState?: CamperState) {
    this.state = computeDerivedTelemetry(initialState ?? createInitialCamperState());
  }

  getState(): CamperState {
    return this.state;
  }

  subscribe(listener: (state: CamperState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  applyPatch(updater: (prev: CamperState) => CamperState): void {
    this.state = computeDerivedTelemetry(updater(this.state), Date.now());
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
