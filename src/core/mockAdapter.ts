import type { CamperState, HardwareAdapter, TelemetryAlert, TelemetryPoint } from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatNowLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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

export function createInitialCamperState(now = Date.now()): CamperState {
  const baseHistory: TelemetryPoint[] = [
    { timeLabel: '09:00', socPercent: 72, solarW: 110, cabinTempC: 19.8 },
    { timeLabel: '10:30', socPercent: 76, solarW: 215, cabinTempC: 20.6 },
    { timeLabel: '12:00', socPercent: 81, solarW: 310, cabinTempC: 22.1 },
    { timeLabel: '13:30', socPercent: 84, solarW: 285, cabinTempC: 22.8 },
    { timeLabel: '15:00', socPercent: 82, solarW: 230, cabinTempC: 22.4 }
  ];

  const initialLat = 39.6029;
  const initialLng = -9.0709;

  return {
    connection: {
      mode: 'simulator',
      status: 'connected',
      lastUpdatedAt: now
    },
    environment: {
      cabinTempC: 22.4,
      outsideTempC: 26.5,
      cabinHumidityPercent: 48
    },
    activeScenario: 'offgrid_eco',
    electrical: {
      battery: {
        chemistry: 'lifepo4',
        socPercent: 82,
        voltage: 13.3,
        currentA: 12.1,
        powerW: 161,
        temperatureC: 19.5,
        capacityAh: 200,
        estimatedMinutesLeft: -1,
        starterBatteryVoltage: 12.7
      },
      solar: {
        powerW: 230,
        currentA: 17.3,
        stage: 'bulk'
      },
      alternator: {
        active: false,
        powerW: 0
      },
      shorePower: {
        connected: false,
        limitA: 10,
        powerW: 0
      },
      inverter: {
        mode: 'off',
        outputW: 0,
        overload: false
      },
      relays12v: {
        waterPump: true,
        cabinLights: true,
        usbOutlets: true,
        aux12v: false
      }
    },
    cooling: {
      ac: {
        power: false,
        mode: 'cool',
        targetTempC: 21,
        fanSpeed: 'auto',
        powerW: 0,
        requiresInverterWhenOffGrid: true
      },
      fridge: {
        power: true,
        mode: 'eco',
        fridgeTempC: 4.2,
        freezerTempC: -14.5,
        powerW: 42,
        doorOpen: false
      },
      roofFan: {
        power: true,
        direction: 'out',
        speedPercent: 40,
        lidOpen: true,
        rainDetected: false
      }
    },
    heating: {
      heater: {
        power: false,
        source: 'diesel',
        mode: 'comfort',
        targetTempC: 20.5,
        level: 2,
        powerW: 0,
        fuelWarning: false
      },
      boiler: {
        power: false,
        mode: 'off',
        waterTempC: 28,
        powerW: 0
      },
      frostProtectionActive: false
    },
    location: {
      lat: initialLat,
      lng: initialLng,
      altitudeM: 42,
      speedKmh: 0,
      headingDeg: 245,
      accuracyM: 6,
      placeName: 'Nazaré · Miradouro Atlântico, Portugal',
      isMoving: false,
      source: 'simulator',
      lastFixAt: now,
      geofence: {
        enabled: true,
        radiusM: 250,
        anchorLat: initialLat,
        anchorLng: initialLng,
        distanceFromAnchorM: 0,
        breached: false
      },
      savedStops: [
        {
          id: 'stop-1',
          name: 'Nazaré · Miradouro Atlântico',
          lat: initialLat,
          lng: initialLng,
          altitudeM: 42,
          savedAt: now - 3600_000 * 4
        },
        {
          id: 'stop-2',
          name: 'Serra da Estrela · Lagoa Comprida',
          lat: 40.3636,
          lng: -7.6431,
          altitudeM: 1600,
          savedAt: now - 86400_000 * 3
        }
      ]
    },
    alerts: [],
    history: baseHistory
  };
}

export function computeDerivedTelemetry(state: CamperState, now = Date.now()): CamperState {
  const { electrical, cooling, heating, environment } = state;

  // Potência de cada equipamento
  const acW = cooling.ac.power
    ? cooling.ac.mode === 'fan'
      ? 95
      : cooling.ac.fanSpeed === 'silent'
        ? 580
        : cooling.ac.fanSpeed === 'high'
          ? 1120
          : 820
    : 0;

  const fridgeW = cooling.fridge.power
    ? cooling.fridge.mode === 'boost'
      ? 68
      : cooling.fridge.mode === 'eco' || cooling.fridge.mode === 'night'
        ? 38
        : 52
    : 0;

  const roofFanW = cooling.roofFan.power ? Math.round(6 + (cooling.roofFan.speedPercent / 100) * 34) : 0;

  const heaterW = heating.heater.power
    ? heating.heater.source === 'electric'
      ? 950
      : heating.heater.source === 'mix'
        ? 520
        : 28 // ventoinha + bomba diesel/gás
    : 0;

  const boilerW =
    heating.boiler.power && heating.boiler.mode !== 'off'
      ? heating.boiler.mode === 'boost'
        ? 850
        : 450
      : 0;

  const relaysW =
    (electrical.relays12v.waterPump ? 6 : 0) +
    (electrical.relays12v.cabinLights ? 14 : 0) +
    (electrical.relays12v.usbOutlets ? 12 : 0) +
    (electrical.relays12v.aux12v ? 18 : 0);

  const ac230LoadW =
    acW +
    (heating.heater.source === 'electric' || heating.heater.source === 'mix' ? heaterW : 0) +
    boilerW;

  const inverterIdleW =
    !electrical.shorePower.connected && electrical.inverter.mode !== 'off'
      ? electrical.inverter.mode === 'eco'
        ? 12
        : 24
      : 0;

  const inverterOutputW = !electrical.shorePower.connected && electrical.inverter.mode !== 'off' ? ac230LoadW : 0;
  const inverterOverload = inverterOutputW > 2000;

  const dcLoadsW =
    fridgeW +
    roofFanW +
    (heating.heater.source === 'diesel' || heating.heater.source === 'gas' ? heaterW : 0) +
    relaysW +
    inverterIdleW +
    Math.round(inverterOutputW * 1.1); // perdas inversor ~10%

  const shoreChargeW = electrical.shorePower.connected
    ? electrical.battery.socPercent < 98
      ? Math.min(electrical.shorePower.limitA * 230 - ac230LoadW, 420)
      : 0
    : 0;

  const shoreInputW = electrical.shorePower.connected ? Math.max(0, ac230LoadW + Math.max(0, shoreChargeW)) : 0;

  const coldChargeBlocked = electrical.battery.chemistry === 'lifepo4' && electrical.battery.temperatureC <= 2;
  const effectiveSolarW = coldChargeBlocked ? 0 : electrical.solar.powerW;
  const effectiveAltW = coldChargeBlocked || !electrical.alternator.active ? 0 : electrical.alternator.powerW;

  const totalChargeW = effectiveSolarW + effectiveAltW + Math.max(0, shoreChargeW);
  const netBatteryW = Math.round(totalChargeW - dcLoadsW);

  // Tensão estimada realista para LiFePO4 12V
  const soc = clamp(electrical.battery.socPercent, 0, 100);
  const baseVoltage =
    electrical.battery.chemistry === 'lifepo4'
      ? 12.0 + (soc / 100) * 1.45 + (netBatteryW > 50 ? 0.25 : netBatteryW < -300 ? -0.35 : 0)
      : 11.6 + (soc / 100) * 1.2 + (netBatteryW > 50 ? 0.4 : netBatteryW < -300 ? -0.45 : 0);

  const voltage = round1(clamp(baseVoltage, 10.5, 14.4));
  const currentA = round1(netBatteryW / Math.max(voltage, 11));

  // Autonomia estimada em minutos quando em descarga líquida
  const usableWh = (soc / 100) * electrical.battery.capacityAh * 12.8;
  const estimatedMinutesLeft =
    netBatteryW < -5 ? Math.max(5, Math.round((usableWh / Math.abs(netBatteryW)) * 60)) : -1;

  // Alertas automáticos
  const alerts: TelemetryAlert[] = [];
  if (state.connection.status === 'offline') {
    alerts.push({
      id: 'offline',
      severity: 'critical',
      code: 'HARDWARE_OFFLINE',
      title: 'Sem comunicação com a autocaravana',
      message: 'Última telemetria expirada. Comandos bloqueados por segurança.',
      timestamp: now
    });
  }
  if (soc <= 12 && !electrical.shorePower.connected) {
    alerts.push({
      id: 'crit-bat',
      severity: 'critical',
      code: 'CRITICAL_BATTERY',
      title: 'Bateria de célula crítica',
      message: `SoC em ${Math.round(soc)}%. Cargas pesadas (AC/Inversor/Elétrico) protegidas.`,
      timestamp: now
    });
  } else if (soc <= 20 && !electrical.shorePower.connected) {
    alerts.push({
      id: 'low-bat',
      severity: 'warning',
      code: 'LOW_BATTERY',
      title: 'Bateria de célula baixa',
      message: `SoC em ${Math.round(soc)}%. Recomenda-se ativar o cenário Off-Grid Eco.`,
      timestamp: now
    });
  }
  if (coldChargeBlocked) {
    alerts.push({
      id: 'cold-bat',
      severity: 'warning',
      code: 'COLD_BATTERY_CHARGE',
      title: 'Proteção de carga a frio (LiFePO4)',
      message: `Temperatura da bateria a ${electrical.battery.temperatureC}°C. Carregamento limitado pelo BMS.`,
      timestamp: now
    });
  }
  const frostProtectionActive = environment.cabinTempC <= 4 || environment.outsideTempC <= 2;
  if (frostProtectionActive) {
    alerts.push({
      id: 'frost',
      severity: 'warning',
      code: 'FROST_RISK',
      title: 'Alerta Anti-Gelo (Frost Control)',
      message: 'Risco de congelamento nos depósitos/tubagens. Considera ligar o aquecimento.',
      timestamp: now
    });
  }
  if (inverterOverload) {
    alerts.push({
      id: 'inv-ovl',
      severity: 'critical',
      code: 'INVERTER_OVERLOAD',
      title: 'Sobrecarga no Inversor 230V',
      message: `Carga atual de ${inverterOutputW}W excede o limite seguro de 2000W.`,
      timestamp: now
    });
  }

  // Cálculo Geofence (distância real Haversine em metros)
  const distanceFromAnchorM = distanceMeters(
    state.location.lat,
    state.location.lng,
    state.location.geofence.anchorLat,
    state.location.geofence.anchorLng
  );
  const geofenceBreached =
    state.location.geofence.enabled && distanceFromAnchorM > state.location.geofence.radiusM;

  if (geofenceBreached) {
    alerts.push({
      id: 'geofence-breach',
      severity: 'critical',
      code: 'GEOFENCE_BREACH',
      title: 'Alerta de Movimento (Geofence)',
      message: `A autocaravana deslocou-se ${distanceFromAnchorM}m do ponto de estacionamento (limite ${state.location.geofence.radiusM}m).`,
      timestamp: now
    });
  }

  return {
    ...state,
    electrical: {
      ...electrical,
      battery: {
        ...electrical.battery,
        socPercent: round1(soc),
        voltage,
        currentA,
        powerW: netBatteryW,
        estimatedMinutesLeft
      },
      solar: {
        ...electrical.solar,
        currentA: round1(effectiveSolarW / Math.max(voltage, 12))
      },
      shorePower: {
        ...electrical.shorePower,
        powerW: Math.round(shoreInputW)
      },
      inverter: {
        ...electrical.inverter,
        outputW: Math.round(inverterOutputW),
        overload: inverterOverload
      }
    },
    cooling: {
      ...cooling,
      ac: { ...cooling.ac, powerW: acW },
      fridge: { ...cooling.fridge, powerW: fridgeW },
      roofFan: { ...cooling.roofFan, powerW: roofFanW }
    },
    heating: {
      ...heating,
      heater: { ...heating.heater, powerW: heaterW },
      boiler: { ...heating.boiler, powerW: boilerW },
      frostProtectionActive
    },
    location: {
      ...state.location,
      geofence: {
        ...state.location.geofence,
        distanceFromAnchorM,
        breached: geofenceBreached
      }
    },
    alerts
  };
}

export class MockAdapter implements HardwareAdapter {
  readonly mode = 'simulator' as const;
  private state: CamperState;
  private listeners = new Set<(state: CamperState) => void>();
  private timerId: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;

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

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  applyPatch(updater: (prev: CamperState) => CamperState): void {
    const next = updater(this.state);
    this.state = computeDerivedTelemetry(next, Date.now());
    this.emit();
  }

  start(): void {
    if (this.timerId) return;
    this.timerId = setInterval(() => this.tick(), 2000);
  }

  stop(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private tick(): void {
    if (this.state.connection.status === 'offline') {
      this.emit();
      return;
    }

    this.tickCount += 1;
    const prev = this.state;
    const { environment, cooling, heating, electrical } = prev;

    // Evolução térmica suave da cabine
    let tempDelta = (environment.outsideTempC - environment.cabinTempC) * 0.015;
    if (cooling.ac.power && cooling.ac.mode === 'cool') {
      tempDelta += clamp((cooling.ac.targetTempC - environment.cabinTempC) * 0.12, -0.35, 0);
    }
    if (heating.heater.power) {
      tempDelta += clamp((heating.heater.targetTempC - environment.cabinTempC) * 0.12, 0, 0.35);
    }
    if (cooling.roofFan.power) {
      tempDelta += (environment.outsideTempC - environment.cabinTempC) * 0.025;
    }

    const nextCabinTemp = round1(clamp(environment.cabinTempC + tempDelta, -5, 48));

    // Evolução da água do boiler
    const boilerTarget =
      !heating.boiler.power || heating.boiler.mode === 'off'
        ? environment.cabinTempC
        : heating.boiler.mode === '40c'
          ? 40
          : heating.boiler.mode === '60c'
            ? 60
            : 68;
    const nextWaterTemp = round1(
      heating.boiler.waterTempC + clamp((boilerTarget - heating.boiler.waterTempC) * 0.08, -0.4, 0.9)
    );

    // Evolução do SoC (acelerada ligeiramente para feedback visível no simulador)
    const capacityWh = electrical.battery.capacityAh * 12.8;
    const socDelta = (electrical.battery.powerW / capacityWh) * 0.18;
    const nextSoc = clamp(electrical.battery.socPercent + socDelta, 0, 100);

    let nextHistory = prev.history;
    if (this.tickCount % 5 === 0) {
      nextHistory = [
        ...prev.history.slice(-11),
        {
          timeLabel: formatNowLabel(),
          socPercent: Math.round(nextSoc),
          solarW: electrical.solar.powerW,
          cabinTempC: nextCabinTemp
        }
      ];
    }

    this.state = computeDerivedTelemetry(
      {
        ...prev,
        connection: {
          ...prev.connection,
          lastUpdatedAt: Date.now()
        },
        environment: {
          ...environment,
          cabinTempC: nextCabinTemp
        },
        electrical: {
          ...electrical,
          battery: {
            ...electrical.battery,
            socPercent: nextSoc
          }
        },
        heating: {
          ...heating,
          boiler: {
            ...heating.boiler,
            waterTempC: nextWaterTemp
          }
        },
        history: nextHistory
      },
      Date.now()
    );
    this.emit();
  }
}
