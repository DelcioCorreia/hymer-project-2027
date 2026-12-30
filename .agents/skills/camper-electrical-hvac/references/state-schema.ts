// Esquema de Estado de Referência — App Autocaravana One UI 9

export type ConnectionMode = 'simulator' | 'mqtt' | 'ble' | 'http_ws';
export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
export type CamperScenarioId = 'sleep' | 'offgrid_eco' | 'shore_230v' | 'driving' | 'away_pet';

export interface BatteryState {
  chemistry: 'lifepo4' | 'agm';
  socPercent: number;           // 0 - 100
  voltage: number;              // ex: 13.3 V
  currentA: number;             // + carga / - descarga
  powerW: number;               // + carga / - descarga
  temperatureC: number;
  capacityAh: number;
  estimatedMinutesLeft: number; // -1 se a carregar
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
    targetTempC: number; // 16 - 30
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
    speedPercent: number; // 10 - 100
    lidOpen: boolean;
    rainDetected: boolean;
  };
}

export interface HeatingState {
  heater: {
    power: boolean;
    source: 'diesel' | 'gas' | 'electric' | 'mix';
    mode: 'comfort' | 'eco' | 'night' | 'boost';
    targetTempC: number; // 10 - 28
    level: number;       // 1 - 5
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
    | 'THERMAL_INTERLOCK';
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
  activeScenario: CamperScenarioId | null;
  electrical: ElectricalState;
  cooling: CoolingState;
  heating: HeatingState;
  alerts: TelemetryAlert[];
}
