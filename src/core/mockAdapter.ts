import type { CamperState, HardwareAdapter, TelemetryAlert } from './types';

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

export function createInitialCamperState(now = Date.now()): CamperState {
  // Coordenadas iniciais reais inspiradas no anexo PAJ Portal (Óbidos, Portugal)
  const initialLat = 39.3606;
  const initialLng = -9.1569;

  return {
    connection: {
      mode: 'simulator',
      status: 'connected',
      lastUpdatedAt: now
    },
    environment: {
      cabinTempC: 20.8,
      outsideTempC: 16.5,
      cabinHumidityPercent: 52
    },
    electrical: {
      batteries: [
        {
          id: '12140BNNH19-A02320',
          name: 'Redodo LiFePO4 #1',
          socPercent: 86,
          voltage: 13.3,
          currentA: 4.5,
          powerW: 60,
          temperatureC: 18.4,
          capacityAh: 140,
          bleConnected: true,
          mosfetEnabled: true
        },
        {
          id: '12140BNNH19-A02383',
          name: 'Redodo LiFePO4 #2',
          socPercent: 88,
          voltage: 13.4,
          currentA: 4.6,
          powerW: 62,
          temperatureC: 18.6,
          capacityAh: 140,
          bleConnected: true,
          mosfetEnabled: true
        }
      ],
      totalSocPercent: 87,
      totalCapacityAh: 280,
      bankVoltage: 13.4,
      netPowerW: 122,
      netCurrentA: 9.1,
      totalLoadW: 118,
      estimatedMinutesLeft: -1,
      renogyDcDc: {
        bleConnected: true,
        solarPowerW: 240,
        solarVoltageV: 22.1,
        solarCurrentA: 10.9,
        solarStage: 'mppt',
        alternatorActive: false,
        alternatorPowerW: 0,
        alternatorCurrentA: 0,
        starterBatteryV: 12.7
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
        bleConnected: true,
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
        bleConnected: true,
        power: true,
        mode: 'eco',
        batteryProtect: 'M',
        fridgeTempC: 4.2,
        fridgeTargetC: 4,
        freezerTempC: -14.8,
        freezerTargetC: -15,
        powerW: 42
      },
      arcaBebidas: {
        displayName: 'Arca Bebidas',
        model: 'Alpicool P18 (18L)',
        bleConnected: true,
        power: true,
        mode: 'eco',
        batteryProtect: 'M',
        currentTempC: 5.5,
        targetTempC: 5,
        powerW: 28
      },
      arcaCongeladora: {
        displayName: 'Arca Congeladora',
        model: 'Alpicool GE50 (45L)',
        bleConnected: true,
        power: true,
        mode: 'max',
        batteryProtect: 'M',
        currentTempC: -17.6,
        targetTempC: -18,
        powerW: 48
      }
    },
    heating: {
      vevorHeater: {
        displayName: 'Aquecedor VEVOR 8kW',
        model: 'VEVOR Diesel 12V 8 kW',
        bleConnected: true,
        power: false,
        controlMode: 'thermostat',
        targetTempC: 21.5,
        powerLevel: 4,
        fuelRateLh: 0,
        cabinTempC: 20.8,
        chamberTempC: 24,
        altitudeMode: false,
        electricalPowerW: 0
      },
      frostProtectionActive: false
    },
    location: {
      deviceName: 'Autocaravana CamperTwins',
      deviceModel: 'PAJ Vehicle Finder 4G 2.0',
      pajConnected: true,
      statusLabel: 'Em Espera',
      trackerBatteryV: 13.4,
      lat: initialLat,
      lng: initialLng,
      altitudeM: 46.2,
      speedKmh: 0,
      headingDeg: 210,
      addressLine: 'Rua do Coreto',
      postalCity: '2500-219 Óbidos',
      country: 'Portugal',
      parkedSinceLabel: 'Estacionada há 1d 00h 41m',
      lastFixAt: now,
      geofence: {
        enabled: true,
        radiusM: 250,
        anchorLat: initialLat,
        anchorLng: initialLng,
        distanceFromAnchorM: 0,
        breached: false
      },
      alarms: [
        {
          id: 'al-1',
          type: 'vibration',
          label: 'Alarme de Finder agitado',
          timestampLabel: '26.09.2026 17:31'
        },
        {
          id: 'al-2',
          type: 'vibration',
          label: 'Alarme de Finder agitado',
          timestampLabel: '17.09.2026 22:40'
        },
        {
          id: 'al-3',
          type: 'speed',
          label: 'Alarme de Velocidade',
          timestampLabel: '17.09.2026 21:48'
        }
      ],
      savedStops: [
        {
          id: 'stop-1',
          name: 'Óbidos · Rua do Coreto',
          lat: initialLat,
          lng: initialLng,
          altitudeM: 46,
          savedAt: now - 3600_000 * 24
        },
        {
          id: 'stop-2',
          name: 'Nazaré · Miradouro Atlântico',
          lat: 39.6029,
          lng: -9.0709,
          altitudeM: 42,
          savedAt: now - 86400_000 * 4
        }
      ]
    },
    connectionsConfig: {
      mode: 'simulator',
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
          connected: true,
          rssi: -54
        },
        {
          id: 'redodo-2',
          name: 'Redodo 140Ah #2 (A02383)',
          brand: 'Redodo',
          category: 'electrical',
          bleId: '12140BNNH19-A02383',
          connected: true,
          rssi: -57
        },
        {
          id: 'renogy-bt2',
          name: 'Renogy DC-DC 50A MPPT',
          brand: 'Renogy BT-2',
          category: 'electrical',
          bleId: 'BT-TH-RENOGY50A',
          connected: true,
          rssi: -61
        },
        {
          id: 'victron-ip22',
          name: 'Blue Smart IP22 12V 30A',
          brand: 'Victron Energy',
          category: 'electrical',
          bleId: 'VICTRON-IP22-30A',
          connected: true,
          rssi: -59
        },
        {
          id: 'alpicool-cr50x',
          name: 'Frigorífico (CR50-X)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-CR50X-HYMER',
          connected: true,
          rssi: -63
        },
        {
          id: 'alpicool-p18',
          name: 'Arca Bebidas (P18 18L)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-P18-BEBIDAS',
          connected: true,
          rssi: -66
        },
        {
          id: 'alpicool-ge50',
          name: 'Arca Congeladora (GE50 45L)',
          brand: 'Alpicool',
          category: 'cooling',
          bleId: 'A1-GE50-CONG',
          connected: true,
          rssi: -68
        },
        {
          id: 'vevor-8kw',
          name: 'Aquecedor VEVOR 8kW',
          brand: 'VEVOR Diesel',
          category: 'heating',
          bleId: 'VEVOR-DIESEL-8KW',
          connected: true,
          rssi: -64
        }
      ]
    },
    alerts: []
  };
}

export function computeDerivedTelemetry(state: CamperState, now = Date.now()): CamperState {
  const { electrical, cooling, heating, environment, location } = state;

  // Consumos reais de cada equipamento
  const frigW = cooling.frigorifico.power
    ? cooling.frigorifico.mode === 'max'
      ? 56
      : 40
    : 0;
  const bebidasW = cooling.arcaBebidas.power
    ? cooling.arcaBebidas.mode === 'max'
      ? 42
      : 26
    : 0;
  const congeladoraW = cooling.arcaCongeladora.power
    ? cooling.arcaCongeladora.mode === 'max'
      ? 58
      : 42
    : 0;

  // VEVOR 8kW: 0.16 a 0.62 L/h conforme nível (1..10) + consumo elétrico ventoinha/bomba
  const vevorLevel = clamp(heating.vevorHeater.powerLevel, 1, 10);
  const vevorFuelRate = heating.vevorHeater.power
    ? Number((0.16 + ((vevorLevel - 1) / 9) * (0.62 - 0.16)).toFixed(2))
    : 0;
  const vevorElecW = heating.vevorHeater.power ? Math.round(14 + vevorLevel * 3.2) : 0;

  // Cargas base (PAJ GPS + luzes/USB standby ~10W)
  const baseLoadW = 10;
  const totalLoadW = frigW + bebidasW + congeladoraW + vevorElecW + baseLoadW;

  // Banco 2x Redodo 140Ah (280Ah)
  const [b1, b2] = electrical.batteries;
  const avgSoc = round1((b1.socPercent + b2.socPercent) / 2);
  const minTemp = Math.min(b1.temperatureC, b2.temperatureC);
  const coldChargeBlocked = minTemp <= 2;

  // Fontes de geração: Solar (Renogy MPPT) + Alternador (Renogy DC-DC) + 220V (Victron IP22 30A)
  const effSolarW = coldChargeBlocked ? 0 : clamp(electrical.renogyDcDc.solarPowerW, 0, electrical.solarArray.totalRatedW);
  const effAltW =
    coldChargeBlocked || !electrical.renogyDcDc.alternatorActive
      ? 0
      : clamp(electrical.renogyDcDc.alternatorPowerW, 0, 660); // 50A * ~13.2V

  let victronW = 0;
  let victronStage = electrical.victronCharger.stage;
  if (electrical.victronCharger.shore220vConnected && !coldChargeBlocked) {
    if (avgSoc >= 99) {
      victronW = 15;
      victronStage = 'float';
    } else if (electrical.victronCharger.nightMode) {
      victronW = 195; // modo silencioso ~15A
      victronStage = 'night';
    } else if (avgSoc > 88) {
      victronW = 240;
      victronStage = 'absorption';
    } else {
      victronW = 395; // 30A * ~13.2V
      victronStage = 'bulk';
    }
  } else {
    victronW = 0;
    victronStage = 'off';
  }

  const totalGenerationW = effSolarW + effAltW + victronW;
  const netPowerW = Math.round(totalGenerationW - totalLoadW);

  const bankVoltage = round1(
    clamp(12.0 + (avgSoc / 100) * 1.42 + (netPowerW > 40 ? 0.25 : netPowerW < -180 ? -0.25 : 0), 10.8, 14.4)
  );
  const netCurrentA = round1(netPowerW / Math.max(bankVoltage, 11));

  // Divisão de corrente/potência pelas 2 baterias Redodo em paralelo
  const activeCount = (b1.mosfetEnabled ? 1 : 0) + (b2.mosfetEnabled ? 1 : 0);
  const share = activeCount > 0 ? 1 / activeCount : 0;

  const nextB1 = {
    ...b1,
    voltage: round1(clamp(12.0 + (b1.socPercent / 100) * 1.42, 10.8, 14.4)),
    powerW: b1.mosfetEnabled ? Math.round(netPowerW * share) : 0,
    currentA: b1.mosfetEnabled ? round1(netCurrentA * share) : 0
  };
  const nextB2 = {
    ...b2,
    voltage: round1(clamp(12.0 + (b2.socPercent / 100) * 1.42, 10.8, 14.4)),
    powerW: b2.mosfetEnabled ? Math.round(netPowerW * share) : 0,
    currentA: b2.mosfetEnabled ? round1(netCurrentA * share) : 0
  };

  // Autonomia estimada (280Ah * 12.8V = 3584Wh)
  const usableWh = (avgSoc / 100) * electrical.totalCapacityAh * 12.8;
  const estimatedMinutesLeft =
    netPowerW < -5 ? Math.max(5, Math.round((usableWh / Math.abs(netPowerW)) * 60)) : -1;

  // Alertas automáticos
  const alerts: TelemetryAlert[] = [];

  if (state.connection.status === 'offline') {
    alerts.push({
      id: 'offline',
      severity: 'critical',
      code: 'HARDWARE_OFFLINE',
      title: 'Sem comunicação com a autocaravana',
      message: 'Telemetria expirada. Verifica o Menu de Ligação (Bluetooth / PAJ).',
      timestamp: now
    });
  }

  if (avgSoc <= 12 && !electrical.victronCharger.shore220vConnected) {
    alerts.push({
      id: 'crit-bat',
      severity: 'critical',
      code: 'CRITICAL_BATTERY',
      title: 'Baterias Redodo em nível crítico',
      message: `Média do banco em ${Math.round(avgSoc)}%. Poupa cargas para proteger as células LiFePO4.`,
      timestamp: now
    });
  } else if (avgSoc <= 20 && !electrical.victronCharger.shore220vConnected) {
    alerts.push({
      id: 'low-bat',
      severity: 'warning',
      code: 'LOW_BATTERY',
      title: 'Baterias Redodo baixas',
      message: `Média do banco em ${Math.round(avgSoc)}%. Liga a 220V (Victron) ou coloca arcas em modo ECO.`,
      timestamp: now
    });
  }

  const socDiff = Math.abs(b1.socPercent - b2.socPercent);
  if (socDiff >= 15) {
    alerts.push({
      id: 'imbalance',
      severity: 'warning',
      code: 'BATTERY_IMBALANCE',
      title: 'Desequilíbrio entre as 2 Baterias Redodo',
      message: `Redodo #1 (${Math.round(b1.socPercent)}%) vs Redodo #2 (${Math.round(b2.socPercent)}%). Carrega até 100% no Victron IP22 para equilibrar.`,
      timestamp: now
    });
  }

  if (coldChargeBlocked) {
    alerts.push({
      id: 'cold-bat',
      severity: 'warning',
      code: 'COLD_BATTERY_CHARGE',
      title: 'Proteção de carga a frio (Redodo LiFePO4)',
      message: `Temperatura da bateria a ${minTemp.toFixed(1)}°C. Carregamento bloqueado pelo BMS.`,
      timestamp: now
    });
  }

  const frostProtectionActive = environment.cabinTempC <= 4 || environment.outsideTempC <= 2;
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

  const distanceFromAnchorM = distanceMeters(
    location.lat,
    location.lng,
    location.geofence.anchorLat,
    location.geofence.anchorLng
  );
  const geofenceBreached = location.geofence.enabled && distanceFromAnchorM > location.geofence.radiusM;
  if (geofenceBreached) {
    alerts.push({
      id: 'geofence-breach',
      severity: 'critical',
      code: 'GEOFENCE_BREACH',
      title: 'Alarme PAJ — Movimento fora do perímetro',
      message: `Autocaravana CamperTwins deslocou-se ${distanceFromAnchorM}m (limite ${location.geofence.radiusM}m).`,
      timestamp: now
    });
  }

  return {
    ...state,
    electrical: {
      ...electrical,
      batteries: [nextB1, nextB2],
      totalSocPercent: avgSoc,
      bankVoltage,
      netPowerW,
      netCurrentA,
      totalLoadW,
      estimatedMinutesLeft,
      renogyDcDc: {
        ...electrical.renogyDcDc,
        solarCurrentA: round1(effSolarW / Math.max(electrical.renogyDcDc.solarVoltageV, 18)),
        alternatorCurrentA: round1(effAltW / Math.max(bankVoltage, 12))
      },
      victronCharger: {
        ...electrical.victronCharger,
        powerW: Math.round(victronW),
        currentA: round1(victronW / Math.max(bankVoltage, 12)),
        stage: victronStage
      }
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
        electricalPowerW: vevorElecW,
        cabinTempC: environment.cabinTempC
      },
      frostProtectionActive
    },
    location: {
      ...location,
      trackerBatteryV: bankVoltage,
      geofence: {
        ...location.geofence,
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
    this.timerId = setInterval(() => this.tick(), 2500);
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

    const prev = this.state;
    const { environment, cooling, heating, electrical } = prev;

    // Evolução suave da temperatura da cabine com VEVOR 8kW
    let cabinDelta = (environment.outsideTempC - environment.cabinTempC) * 0.012;
    if (heating.vevorHeater.power) {
      cabinDelta += clamp((heating.vevorHeater.targetTempC - environment.cabinTempC) * 0.14, 0, 0.45);
    }
    const nextCabinTemp = round1(clamp(environment.cabinTempC + cabinDelta, -5, 42));

    // Evolução das temperaturas dos 3 equipamentos Alpicool
    const stepToward = (curr: number, target: number, on: boolean) => {
      const dest = on ? target : environment.cabinTempC;
      return round1(curr + clamp((dest - curr) * 0.09, -0.35, 0.35));
    };

    const capacityWh = electrical.totalCapacityAh * 12.8;
    const socDelta = (electrical.netPowerW / capacityWh) * 0.15;

    const [b1, b2] = electrical.batteries;

    this.state = computeDerivedTelemetry(
      {
        ...prev,
        connection: { ...prev.connection, lastUpdatedAt: Date.now() },
        environment: { ...environment, cabinTempC: nextCabinTemp },
        electrical: {
          ...electrical,
          batteries: [
            { ...b1, socPercent: clamp(b1.socPercent + socDelta, 0, 100) },
            { ...b2, socPercent: clamp(b2.socPercent + socDelta, 0, 100) }
          ]
        },
        cooling: {
          frigorifico: {
            ...cooling.frigorifico,
            fridgeTempC: stepToward(
              cooling.frigorifico.fridgeTempC,
              cooling.frigorifico.fridgeTargetC,
              cooling.frigorifico.power
            ),
            freezerTempC: stepToward(
              cooling.frigorifico.freezerTempC,
              cooling.frigorifico.freezerTargetC,
              cooling.frigorifico.power
            )
          },
          arcaBebidas: {
            ...cooling.arcaBebidas,
            currentTempC: stepToward(
              cooling.arcaBebidas.currentTempC,
              cooling.arcaBebidas.targetTempC,
              cooling.arcaBebidas.power
            )
          },
          arcaCongeladora: {
            ...cooling.arcaCongeladora,
            currentTempC: stepToward(
              cooling.arcaCongeladora.currentTempC,
              cooling.arcaCongeladora.targetTempC,
              cooling.arcaCongeladora.power
            )
          }
        },
        heating: {
          ...heating,
          vevorHeater: {
            ...heating.vevorHeater,
            chamberTempC: heating.vevorHeater.power
              ? Math.min(185, Math.round(heating.vevorHeater.chamberTempC + 14))
              : Math.max(22, Math.round(heating.vevorHeater.chamberTempC - 10))
          }
        }
      },
      Date.now()
    );
    this.emit();
  }
}
