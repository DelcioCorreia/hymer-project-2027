import { describe, expect, it } from 'vitest';
import { CamperController } from './controller';
import { MockAdapter } from './mockAdapter';

describe('CamperController — Hymer Project 2027 (Hardware Real)', () => {
  it('calcula consumo líquido positivo com solar/alternador/220V e negativo à noite', () => {
    const controller = new CamperController(new MockAdapter());
    expect(controller.getState().electrical.netPowerW).toBeGreaterThan(0);

    controller.simulateCondition('night_drain');
    expect(controller.getState().electrical.netPowerW).toBeLessThan(0);

    controller.simulateCondition('shore_220v');
    expect(controller.getState().electrical.victronCharger.powerW).toBeGreaterThan(0);
    expect(controller.getState().electrical.netPowerW).toBeGreaterThan(0);
  });

  it('deteta desequilíbrio entre as 2 baterias Redodo 140Ah (43% vs 96%)', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('imbalance');
    const state = controller.getState();
    expect(state.alerts.some((a) => a.code === 'BATTERY_IMBALANCE')).toBe(true);
  });

  it('controla os 3 equipamentos Alpicool (Frigorífico 2 zonas, Arca Bebidas, Arca Congeladora)', () => {
    const controller = new CamperController(new MockAdapter());
    controller.setFrigorifico({ fridgeTargetC: 3, freezerTargetC: -18 });
    controller.setArcaBebidas({ targetTempC: 2 });
    controller.setArcaCongeladora({ targetTempC: -20 });

    const { cooling } = controller.getState();
    expect(cooling.frigorifico.fridgeTargetC).toBe(3);
    expect(cooling.frigorifico.freezerTargetC).toBe(-18);
    expect(cooling.arcaBebidas.targetTempC).toBe(2);
    expect(cooling.arcaCongeladora.targetTempC).toBe(-20);
  });

  it('calcula consumo de gasóleo do VEVOR 8kW (0.16 a 0.62 L/h) e protege arranque em bateria crítica', () => {
    const controller = new CamperController(new MockAdapter());
    controller.setVevorHeater({ power: true, powerLevel: 10 });
    expect(controller.getState().heating.vevorHeater.fuelRateLh).toBe(0.62);

    controller.setVevorHeater({ power: false });
    controller.simulateCondition('low_battery');
    const blocked = controller.setVevorHeater({ power: true });
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedReason).toBe('CRITICAL_BATTERY');
  });

  it('deteta saída do perímetro Geofence do PAJ Vehicle Finder 4G 2.0', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('geofence_breach');
    const state = controller.getState();
    expect(state.location.geofence.breached).toBe(true);
    expect(state.alerts.some((a) => a.code === 'GEOFENCE_BREACH')).toBe(true);
  });

  it('gere ligações Bluetooth no Menu de Ligação e reflete no equipamento', () => {
    const controller = new CamperController(new MockAdapter());
    controller.toggleBleDevice('redodo-1');
    expect(controller.getState().electrical.batteries[0].bleConnected).toBe(false);
  });
});
