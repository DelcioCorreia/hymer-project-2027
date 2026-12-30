import { describe, expect, it } from 'vitest';
import { CamperController } from './controller';
import { MockAdapter } from './mockAdapter';

describe('CamperController — Regras de Segurança (Fail-Safe)', () => {
  it('desliga o aquecimento automaticamente ao ligar AC em modo frio (interlock térmico)', () => {
    const controller = new CamperController(new MockAdapter());
    controller.setHeater({ power: true, source: 'diesel', targetTempC: 22 });
    expect(controller.getState().heating.heater.power).toBe(true);

    const result = controller.setAc({ power: true, mode: 'cool' }, { autoEnableInverter: true });
    expect(result.ok).toBe(true);
    expect(result.notice).toContain('Interlock térmico');
    expect(controller.getState().cooling.ac.power).toBe(true);
    expect(controller.getState().heating.heater.power).toBe(false);
  });

  it('desliga o AC automaticamente ao ligar o aquecimento (interlock inverso)', () => {
    const controller = new CamperController(new MockAdapter());
    controller.setAc({ power: true, mode: 'cool' }, { autoEnableInverter: true });
    expect(controller.getState().cooling.ac.power).toBe(true);

    const result = controller.setHeater({ power: true, source: 'diesel' });
    expect(result.ok).toBe(true);
    expect(controller.getState().heating.heater.power).toBe(true);
    expect(controller.getState().cooling.ac.power).toBe(false);
  });

  it('bloqueia AC e aquecimento elétrico quando a bateria está crítica (<= 12%) sem rede 230V', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('low_battery');

    const acBlocked = controller.setAc({ power: true, mode: 'cool' }, { autoEnableInverter: true });
    expect(acBlocked.ok).toBe(false);
    expect(acBlocked.blockedReason).toBe('CRITICAL_BATTERY');

    const electricHeaterBlocked = controller.setHeater({ power: true, source: 'electric' });
    expect(electricHeaterBlocked.ok).toBe(false);
    expect(electricHeaterBlocked.blockedReason).toBe('CRITICAL_BATTERY');

    // Mas permite aquecimento diesel (baixo consumo elétrico) e frigorífico 12V
    const dieselOk = controller.setHeater({ power: true, source: 'diesel' });
    expect(dieselOk.ok).toBe(true);
  });

  it('exige inversor ligado para AC em modo off-grid', () => {
    const controller = new CamperController(new MockAdapter());
    const result = controller.setAc({ power: true, mode: 'cool' });
    expect(result.ok).toBe(false);
    expect(result.blockedReason).toBe('NEEDS_INVERTER');
  });

  it('bloqueia comandos quando a autocaravana está offline', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('toggle_offline');

    const res = controller.toggleRelay('waterPump');
    expect(res.ok).toBe(false);
    expect(res.blockedReason).toBe('OFFLINE');
  });

  it('ativa alerta anti-gelo e proteção de carga a frio LiFePO4 em temperaturas negativas', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('frost');

    const state = controller.getState();
    expect(state.heating.frostProtectionActive).toBe(true);
    expect(state.alerts.some((a) => a.code === 'FROST_RISK')).toBe(true);
    expect(state.alerts.some((a) => a.code === 'COLD_BATTERY_CHARGE')).toBe(true);
  });

  it('deteta saída do perímetro Geofence e gera alerta crítico de movimento', () => {
    const controller = new CamperController(new MockAdapter());
    controller.simulateCondition('geofence_breach');

    const state = controller.getState();
    expect(state.location.geofence.breached).toBe(true);
    expect(state.location.geofence.distanceFromAnchorM).toBeGreaterThan(250);
    expect(state.alerts.some((a) => a.code === 'GEOFENCE_BREACH')).toBe(true);
  });

  it('guarda novas paragens no histórico de localização', () => {
    const controller = new CamperController(new MockAdapter());
    const before = controller.getState().location.savedStops.length;
    const res = controller.saveCurrentStop('Praia da Costa Nova');
    expect(res.ok).toBe(true);
    expect(controller.getState().location.savedStops.length).toBe(before + 1);
    expect(controller.getState().location.savedStops[0].name).toBe('Praia da Costa Nova');
  });
});
