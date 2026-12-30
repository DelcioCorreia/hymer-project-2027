import { Capacitor } from '@capacitor/core';
import { BleClient, type ScanResult } from '@capacitor-community/bluetooth-le';

/**
 * Perfis GATT conhecidos dos equipamentos reais da Hymer Project 2027.
 */
export const HYMER_BLE_PROFILES = {
  redodo: {
    namePrefixes: ['12140BNNH19', 'Redodo', 'L-12V'],
    serviceUuid: '0000ffe0-0000-1000-8000-00805f9b34fb',
    notifyCharUuid: '0000ffe1-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000ffe2-0000-1000-8000-00805f9b34fb'
  },
  renogyBt2: {
    namePrefixes: ['BT-TH-', 'RNGRBP', 'Renogy'],
    writeServiceUuid: '0000ffd0-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '0000ffd1-0000-1000-8000-00805f9b34fb',
    notifyServiceUuid: '0000fff0-0000-1000-8000-00805f9b34fb',
    notifyCharUuid: '0000fff1-0000-1000-8000-00805f9b34fb'
  },
  victron: {
    namePrefixes: ['Blue Smart', 'Victron', 'IP22'],
    manufacturerId: 0x02e1
  },
  alpicool: {
    namePrefixes: ['A1-', 'Alpicool', 'WT-', 'CR50', 'P18', 'GE50'],
    serviceUuid: '00001234-0000-1000-8000-00805f9b34fb',
    writeCharUuid: '00001235-0000-1000-8000-00805f9b34fb',
    notifyCharUuid: '00001236-0000-1000-8000-00805f9b34fb'
  },
  vevorHeater: {
    namePrefixes: ['AirHeater', 'VEVOR', 'BYD-', 'Heater'],
    serviceUuid: '0000ffe0-0000-1000-8000-00805f9b34fb',
    charUuid: '0000ffe1-0000-1000-8000-00805f9b34fb'
  }
} as const;

export interface DiscoveredBleDevice {
  deviceId: string;
  name: string;
  rssi: number;
}

let bleInitialized = false;

export function isNativeBleAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initBleClient(): Promise<boolean> {
  if (!isNativeBleAvailable()) return false;
  if (bleInitialized) return true;
  await BleClient.initialize({ androidNeverForLocation: true });
  bleInitialized = true;
  return true;
}

/**
 * Procura dispositivos BLE reais em redor da autocaravana durante `durationMs` ms.
 */
export async function scanRealBleDevices(durationMs = 5000): Promise<DiscoveredBleDevice[]> {
  await initBleClient();
  const found = new Map<string, DiscoveredBleDevice>();

  await BleClient.requestLEScan({}, (result: ScanResult) => {
    const devName = result.device.name || result.localName || '';
    if (!devName) return;
    found.set(result.device.deviceId, {
      deviceId: result.device.deviceId,
      name: devName,
      rssi: result.rssi ?? -70
    });
  });

  await new Promise((resolve) => setTimeout(resolve, durationMs));
  await BleClient.stopLEScan();
  return Array.from(found.values()).sort((a, b) => b.rssi - a.rssi);
}

export async function connectBleDevice(deviceId: string): Promise<void> {
  await initBleClient();
  await BleClient.connect(deviceId);
}

export async function disconnectBleDevice(deviceId: string): Promise<void> {
  if (!isNativeBleAvailable()) return;
  await BleClient.disconnect(deviceId);
}
