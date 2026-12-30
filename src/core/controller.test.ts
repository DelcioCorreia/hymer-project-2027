import { describe, expect, it } from 'vitest';
import { CamperStore } from './camperStore';
import { CamperController } from './controller';

describe('CamperController — Produção Hymer Project 2027 (Sem Simulador)', () => {
  it('inicia limpo sem valores simulados até receber dados reais BLE/PAJ', () => {
    const controller = new CamperController(new CamperStore());
    const state = controller.getState();
    expect(state.electrical.totalSocPercent).toBe(0);
    expect(state.location.hasFix).toBe(false);
    expect(state.connectionsConfig.devices.every((d) => !d.connected)).toBe(true);
  });

  it('calcula desequilíbrio entre as 2 Redodo quando ambas estão ligadas via BLE', () => {
    const controller = new CamperController(new CamperStore());
    controller.applyTelemetry((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        batteries: [
          { ...prev.electrical.batteries[0], bleConnected: true, voltage: 13.1, socPercent: 43 },
          { ...prev.electrical.batteries[1], bleConnected: true, voltage: 13.4, socPercent: 96 }
        ]
      }
    }));

    const state = controller.getState();
    expect(state.alerts.some((a) => a.code === 'BATTERY_IMBALANCE')).toBe(true);
  });

  it('bloqueia arranque do VEVOR 8kW quando baterias reais estão críticas (<= 12%) sem 220V', () => {
    const controller = new CamperController(new CamperStore());
    controller.applyTelemetry((prev) => ({
      ...prev,
      electrical: {
        ...prev.electrical,
        batteries: [
          { ...prev.electrical.batteries[0], bleConnected: true, voltage: 12.1, socPercent: 10 },
          { ...prev.electrical.batteries[1], bleConnected: true, voltage: 12.1, socPercent: 11 }
        ]
      }
    }));

    const blocked = controller.setVevorHeater({ power: true });
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedReason).toBe('CRITICAL_BATTERY');
  });

  it('atualiza localização real vinda do PAJ Portal e deteta violação de Geofence', () => {
    const controller = new CamperController(new CamperStore());
    controller.applyPajLiveSnapshot({
      deviceName: 'Autocaravana CamperTwins',
      deviceModel: 'PAJ Vehicle Finder 4G 2.0',
      lat: 39.3606,
      lng: -9.1569,
      speedKmh: 0,
      altitudeM: 46.2,
      headingDeg: 180,
      trackerBatteryV: 13.4,
      lastFixAt: Date.now(),
      statusLabel: 'Em Espera',
      alarms: []
    });
    controller.setGeofence({ enabled: true, radiusM: 250, recenter: true });

    controller.applyPajLiveSnapshot({
      deviceName: 'Autocaravana CamperTwins',
      deviceModel: 'PAJ Vehicle Finder 4G 2.0',
      lat: 39.366,
      lng: -9.152,
      speedKmh: 42,
      altitudeM: 48,
      headingDeg: 90,
      trackerBatteryV: 13.5,
      lastFixAt: Date.now(),
      statusLabel: 'Em Movimento',
      alarms: []
    });

    const state = controller.getState();
    expect(state.location.hasFix).toBe(true);
    expect(state.location.geofence.breached).toBe(true);
    expect(state.alerts.some((a) => a.code === 'GEOFENCE_BREACH')).toBe(true);
  });
});
