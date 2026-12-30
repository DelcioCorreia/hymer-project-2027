export type ConnectionMode = 'simulator' | 'ble_live';
export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
export type ThemeMode = 'dark' | 'light' | 'night-sleep';

export interface RedodoBatteryUnit {
  id: string;           // ex: 12140BNNH19-A02320
  name: string;         // ex: Redodo #1
  socPercent: number;   // 0 - 100
  voltage: number;      // V
  currentA: number;     // + carga / - descarga
  powerW: number;       // W
  temperatureC: number; // °C
  capacityAh: number;   // 140 Ah
  bleConnected: boolean;
  mosfetEnabled: boolean;
}

export interface ElectricalState {
  batteries: [RedodoBatteryUnit, RedodoBatteryUnit];
  totalSocPercent: number;
  totalCapacityAh: number; // 280 Ah
  bankVoltage: number;
  netPowerW: number;       // positivo = a carregar, negativo = a consumir
  netCurrentA: number;
  totalLoadW: number;
  estimatedMinutesLeft: number; // -1 quando em carga líquida
  // Renogy MPPT 12V 50A DC-DC + BT-2
  renogyDcDc: {
    bleConnected: boolean;
    solarPowerW: number;
    solarVoltageV: number;
    solarCurrentA: number;
    solarStage: 'off' | 'mppt' | 'boost' | 'float';
    alternatorActive: boolean;
    alternatorPowerW: number;
    alternatorCurrentA: number;
    starterBatteryV: number;
  };
  // 3× Enjoy Solar ES150-12M10 (150W cada = 450W pico)
  solarArray: {
    panelModel: string;
    panelCount: number;
    ratedPanelW: number;
    totalRatedW: number;
    vmpV: number;
    impA: number;
  };
  // Victron Energy Blue Smart IP22 12V 30A (220V)
  victronCharger: {
    bleConnected: boolean;
    shore220vConnected: boolean;
    powerW: number;
    currentA: number;
    stage: 'off' | 'bulk' | 'absorption' | 'float' | 'storage' | 'night';
    profile: 'li-ion' | 'normal' | 'high' | 'recondition';
    nightMode: boolean;
  };
}

export type AlpicoolMode = 'max' | 'eco';
export type BatteryProtectLevel = 'H' | 'M' | 'L';

export interface CoolingState {
  // Alpicool CR50-X (2 zonas: Frigorífico + Congelador)
  frigorifico: {
    displayName: 'Frigorífico';
    model: 'Alpicool CR50-X';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    fridgeTempC: number;
    fridgeTargetC: number;  // 0 a 10°C
    freezerTempC: number;
    freezerTargetC: number; // -20 a 0°C
    powerW: number;
  };
  // Alpicool P18 (18L)
  arcaBebidas: {
    displayName: 'Arca Bebidas';
    model: 'Alpicool P18 (18L)';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    currentTempC: number;
    targetTempC: number; // -20 a +20°C
    powerW: number;
  };
  // Alpicool GE50 (45L)
  arcaCongeladora: {
    displayName: 'Arca Congeladora';
    model: 'Alpicool GE50 (45L)';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    currentTempC: number;
    targetTempC: number; // -20 a +20°C
    powerW: number;
  };
}

export interface HeatingState {
  // VEVOR Aquecedor de Ar Diesel Tudo-em-Um 12V 8 kW (0.16–0.62 L/h)
  vevorHeater: {
    displayName: 'Aquecedor VEVOR 8kW';
    model: 'VEVOR Diesel 12V 8 kW';
    bleConnected: boolean;
    power: boolean;
    controlMode: 'thermostat' | 'level';
    targetTempC: number; // 8 a 36°C
    powerLevel: number;  // 1 a 10
    fuelRateLh: number;  // 0.16 a 0.62 L/h
    cabinTempC: number;
    chamberTempC: number;
    altitudeMode: boolean;
    electricalPowerW: number; // ~15-45W em operação, ~110W arranque
  };
  frostProtectionActive: boolean;
}

export interface PajAlarmItem {
  id: string;
  type: 'vibration' | 'speed' | 'geofence' | 'battery';
  label: string;
  timestampLabel: string;
}

export interface SavedStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  altitudeM: number;
  savedAt: number;
}

export interface LocationState {
  // PAJ Vehicle Finder 4G 2.0
  deviceName: string;
  deviceModel: string;
  pajConnected: boolean;
  statusLabel: 'Em Espera' | 'Em Movimento' | 'Offline';
  trackerBatteryV: number;
  lat: number;
  lng: number;
  altitudeM: number;
  speedKmh: number;
  headingDeg: number;
  addressLine: string;
  postalCity: string;
  country: string;
  parkedSinceLabel: string;
  lastFixAt: number;
  geofence: {
    enabled: boolean;
    radiusM: 100 | 250 | 500;
    anchorLat: number;
    anchorLng: number;
    distanceFromAnchorM: number;
    breached: boolean;
  };
  alarms: PajAlarmItem[];
  savedStops: SavedStop[];
}

export interface BleDeviceEntry {
  id: string;
  name: string;
  brand: string;
  category: 'electrical' | 'cooling' | 'heating';
  bleId: string;
  connected: boolean;
  rssi: number;
}

export interface ConnectionSettings {
  mode: ConnectionMode;
  blePermissionsGranted: boolean;
  locationPermissionGranted: boolean;
  installApkPermissionGranted: boolean;
  pajPortalEmail: string;
  pajPortalLoggedIn: boolean;
  devices: BleDeviceEntry[];
}

export interface TelemetryAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  code:
    | 'LOW_BATTERY'
    | 'CRITICAL_BATTERY'
    | 'COLD_BATTERY_CHARGE'
    | 'FROST_RISK'
    | 'HARDWARE_OFFLINE'
    | 'GEOFENCE_BREACH'
    | 'BATTERY_IMBALANCE';
  title: string;
  message: string;
  timestamp: number;
}

export interface CamperState {
  connection: {
    mode: ConnectionMode;
    status: ConnectionStatus;
    lastUpdatedAt: number;
  };
  environment: {
    cabinTempC: number;
    outsideTempC: number;
    cabinHumidityPercent: number;
  };
  electrical: ElectricalState;
  cooling: CoolingState;
  heating: HeatingState;
  location: LocationState;
  connectionsConfig: ConnectionSettings;
  alerts: TelemetryAlert[];
}

export interface CommandResult {
  ok: boolean;
  blockedReason?: 'OFFLINE' | 'CRITICAL_BATTERY';
  notice?: string;
}

export interface HardwareAdapter {
  readonly mode: ConnectionMode;
  getState(): CamperState;
  subscribe(listener: (state: CamperState) => void): () => void;
  start(): void;
  stop(): void;
  applyPatch(updater: (prev: CamperState) => CamperState): void;
}
