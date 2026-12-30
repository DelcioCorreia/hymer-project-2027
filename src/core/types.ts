export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
export type ThemeMode = 'dark' | 'light' | 'night-sleep';

export interface RedodoBatteryUnit {
  id: string;           // ex: 12140BNNH19-A02320
  name: string;         // ex: Redodo LiFePO4 #1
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
  estimatedMinutesLeft: number; // -1 quando em carga líquida ou sem leitura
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
  solarArray: {
    panelModel: string;
    panelCount: number;
    ratedPanelW: number;
    totalRatedW: number;
    vmpV: number;
    impA: number;
  };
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
  frigorifico: {
    displayName: 'Frigorífico';
    model: 'Alpicool CR50-X';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    fridgeTempC: number | null;
    fridgeTargetC: number;
    freezerTempC: number | null;
    freezerTargetC: number;
    powerW: number;
  };
  arcaBebidas: {
    displayName: 'Arca Bebidas';
    model: 'Alpicool P18 (18L)';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    currentTempC: number | null;
    targetTempC: number;
    powerW: number;
  };
  arcaCongeladora: {
    displayName: 'Arca Congeladora';
    model: 'Alpicool GE50 (45L)';
    bleConnected: boolean;
    power: boolean;
    mode: AlpicoolMode;
    batteryProtect: BatteryProtectLevel;
    currentTempC: number | null;
    targetTempC: number;
    powerW: number;
  };
}

export interface HeatingState {
  vevorHeater: {
    displayName: 'Aquecedor VEVOR 8kW';
    model: 'VEVOR Diesel 12V 8 kW';
    bleConnected: boolean;
    power: boolean;
    controlMode: 'thermostat' | 'level';
    targetTempC: number;
    powerLevel: number;
    fuelRateLh: number;
    cabinTempC: number | null;
    chamberTempC: number | null;
    altitudeMode: boolean;
    electricalPowerW: number;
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
  deviceName: string;
  deviceModel: string;
  pajConnected: boolean;
  hasFix: boolean;
  statusLabel: 'Em Espera' | 'Em Movimento' | 'Desligado';
  trackerBatteryV: number;
  lat: number | null;
  lng: number | null;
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
    anchorLat: number | null;
    anchorLng: number | null;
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
  rssi: number | null;
}

export interface ConnectionSettings {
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
    | 'GEOFENCE_BREACH'
    | 'BATTERY_IMBALANCE';
  title: string;
  message: string;
  timestamp: number;
}

export interface CamperState {
  environment: {
    cabinTempC: number | null;
    outsideTempC: number | null;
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
  blockedReason?: 'CRITICAL_BATTERY';
  notice?: string;
}

export interface StateStore {
  getState(): CamperState;
  subscribe(listener: (state: CamperState) => void): () => void;
  applyPatch(updater: (prev: CamperState) => CamperState): void;
}
