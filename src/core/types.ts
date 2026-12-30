export type ConnectionMode = 'simulator' | 'mqtt' | 'ble' | 'http_ws';
export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
export type CamperScenarioId = 'sleep' | 'offgrid_eco' | 'shore_230v' | 'driving' | 'away_pet';
export type ThemeMode = 'dark' | 'light' | 'night-sleep';

export interface BatteryState {
  chemistry: 'lifepo4' | 'agm';
  socPercent: number;
  voltage: number;
  currentA: number;
  powerW: number;
  temperatureC: number;
  capacityAh: number;
  estimatedMinutesLeft: number; // -1 quando em carga líquida
  starterBatteryVoltage: number;
}

export interface ElectricalState {
  battery: BatteryState;
  solar: {
    powerW: number;
    currentA: number;
    stage: 'off' | 'bulk' | 'absorption' | 'float';
  };
  alternator: {
    active: boolean;
    powerW: number;
  };
  shorePower: {
    connected: boolean;
    limitA: 6 | 10 | 16;
    powerW: number;
  };
  inverter: {
    mode: 'off' | 'on' | 'eco';
    outputW: number;
    overload: boolean;
  };
  relays12v: {
    waterPump: boolean;
    cabinLights: boolean;
    usbOutlets: boolean;
    aux12v: boolean;
  };
}

export interface CoolingState {
  ac: {
    power: boolean;
    mode: 'cool' | 'dry' | 'fan' | 'auto';
    targetTempC: number;
    fanSpeed: 'auto' | 'low' | 'mid' | 'high' | 'silent';
    powerW: number;
    requiresInverterWhenOffGrid: boolean;
  };
  fridge: {
    power: boolean;
    mode: 'normal' | 'eco' | 'night' | 'boost';
    fridgeTempC: number;
    freezerTempC: number;
    powerW: number;
    doorOpen: boolean;
  };
  roofFan: {
    power: boolean;
    direction: 'in' | 'out';
    speedPercent: number;
    lidOpen: boolean;
    rainDetected: boolean;
    powerW?: number;
  };
}

export interface HeatingState {
  heater: {
    power: boolean;
    source: 'diesel' | 'gas' | 'electric' | 'mix';
    mode: 'comfort' | 'eco' | 'night' | 'boost';
    targetTempC: number;
    level: number;
    powerW: number;
    fuelWarning: boolean;
  };
  boiler: {
    power: boolean;
    mode: 'off' | '40c' | '60c' | 'boost';
    waterTempC: number;
    powerW: number;
  };
  frostProtectionActive: boolean;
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
  lat: number;
  lng: number;
  altitudeM: number;
  speedKmh: number;
  headingDeg: number;
  accuracyM: number;
  placeName: string;
  isMoving: boolean;
  source: 'simulator' | 'device_gps' | 'tracker';
  lastFixAt: number;
  geofence: {
    enabled: boolean;
    radiusM: 100 | 250 | 500;
    anchorLat: number;
    anchorLng: number;
    distanceFromAnchorM: number;
    breached: boolean;
  };
  savedStops: SavedStop[];
}

export interface TelemetryAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  code:
    | 'LOW_BATTERY'
    | 'CRITICAL_BATTERY'
    | 'COLD_BATTERY_CHARGE'
    | 'FROST_RISK'
    | 'INVERTER_OVERLOAD'
    | 'HARDWARE_OFFLINE'
    | 'THERMAL_INTERLOCK'
    | 'GEOFENCE_BREACH';
  title: string;
  message: string;
  timestamp: number;
}

export interface TelemetryPoint {
  timeLabel: string;
  socPercent: number;
  solarW: number;
  cabinTempC: number;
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
  activeScenario: CamperScenarioId | null;
  electrical: ElectricalState;
  cooling: CoolingState;
  heating: HeatingState;
  location: LocationState;
  alerts: TelemetryAlert[];
  history: TelemetryPoint[];
}

export interface CommandResult {
  ok: boolean;
  blockedReason?: 'OFFLINE' | 'CRITICAL_BATTERY' | 'NEEDS_INVERTER';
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
