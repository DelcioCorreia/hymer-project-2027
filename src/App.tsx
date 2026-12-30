import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Car,
  CheckCircle2,
  Droplets,
  Fan,
  Flame,
  Home,
  Lightbulb,
  Moon,
  PawPrint,
  Plug,
  Power,
  RefreshCw,
  Settings,
  ShieldAlert,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
  Zap
} from 'lucide-react';
import { BottomSheet } from './components/BottomSheet';
import { PillSlider } from './components/PillSlider';
import { CamperController } from './core/controller';
import { MockAdapter } from './core/mockAdapter';
import type { CamperScenarioId, CamperState, CommandResult, ThemeMode } from './core/types';
import { checkForApkUpdate, getAppVersionInfo, type UpdateCheckResult } from './core/updater';

type TabId = 'home' | 'energy' | 'climate' | 'system';

interface PendingSheet {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

function formatMinutes(min: number): string {
  if (min < 0) return 'A carregar';
  const hours = Math.floor(min / 60);
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  if (days > 0) return `${days}d ${remH}h`;
  if (hours > 0) return `${hours}h ${min % 60}m`;
  return `${min} min`;
}

export const App: React.FC = () => {
  const controller = useMemo(() => new CamperController(new MockAdapter()), []);
  const [state, setState] = useState<CamperState>(() => controller.getState());
  const [tab, setTab] = useState<TabId>('home');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<PendingSheet | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const appVersion = useMemo(() => getAppVersionInfo(), []);

  useEffect(() => {
    const unsub = controller.subscribe(setState);
    controller.start();
    return () => {
      unsub();
      controller.stop();
    };
  }, [controller]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const showNotice = (msg: string) => setToast(msg);

  const handleResult = (res: CommandResult, onOverride?: () => void) => {
    if (res.ok) {
      if (res.notice) showNotice(res.notice);
      return;
    }

    if (res.blockedReason === 'CRITICAL_BATTERY' && onOverride) {
      setSheet({
        title: 'Proteção de Bateria Crítica',
        description: `${res.notice ?? ''} Queres forçar a ativação mesmo com risco de descarga profunda?`,
        confirmLabel: 'Forçar ativação',
        danger: true,
        onConfirm: () => {
          setSheet(null);
          onOverride();
        }
      });
      return;
    }

    if (res.blockedReason === 'NEEDS_INVERTER' && onOverride) {
      setSheet({
        title: 'Ligar Inversor 230V?',
        description: res.notice ?? 'O Ar Condicionado precisa do Inversor 230V ligado em modo off-grid.',
        confirmLabel: 'Ligar Inversor + AC',
        onConfirm: () => {
          setSheet(null);
          onOverride();
        }
      });
      return;
    }

    if (res.notice) showNotice(res.notice);
  };

  const runUpdateCheck = async () => {
    setCheckingUpdate(true);
    const res = await checkForApkUpdate();
    setUpdateInfo(res);
    setCheckingUpdate(false);
    if (res.status === 'update_available' && res.remote) {
      showNotice(`Nova versão v${res.remote.versionName} disponível!`);
    }
  };

  useEffect(() => {
    void runUpdateCheck();
  }, []);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : prev === 'light' ? 'night-sleep' : 'dark'));
  };

  const applyScenario = (id: CamperScenarioId, label: string) => {
    const res = controller.applyScenario(id);
    if (res.ok) {
      if (id === 'sleep') setTheme('night-sleep');
      else if (theme === 'night-sleep') setTheme('dark');
      showNotice(`Cenário "${label}" ativado.`);
    } else {
      handleResult(res);
    }
  };

  const { electrical, cooling, heating, environment, connection, alerts } = state;
  const soc = Math.round(electrical.battery.socPercent);
  const ringCircumference = 2 * Math.PI * 52;
  const ringOffset = ringCircumference * (1 - soc / 100);
  const ringColor =
    soc <= 15 ? 'var(--semantic-danger)' : soc <= 25 ? 'var(--semantic-warn)' : 'var(--semantic-solar)';

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <nav className="floating-nav" aria-label="Navegação principal">
        <button
          type="button"
          className={`nav-item ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <Home size={20} />
          <span>Início</span>
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'energy' ? 'active' : ''}`}
          onClick={() => setTab('energy')}
        >
          <Zap size={20} />
          <span>Energia</span>
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'climate' ? 'active' : ''}`}
          onClick={() => setTab('climate')}
        >
          <Thermometer size={20} />
          <span>Clima</span>
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'system' ? 'active' : ''}`}
          onClick={() => setTab('system')}
        >
          <Settings size={20} />
          <span>Sistema</span>
        </button>
      </nav>

      <main className="main-content">
        <header className="viewing-header">
          <div className="viewing-title-group">
            <span className="viewing-eyebrow">Hymer Project 2027 · One UI 9</span>
            <h1 className="viewing-title">
              {tab === 'home' && 'Painel da Autocaravana'}
              {tab === 'energy' && 'Sistema Elétrico'}
              {tab === 'climate' && 'Frio e Aquecimento'}
              {tab === 'system' && 'Sistema e Atualizações'}
            </h1>
          </div>

          <div className="header-pills">
            <span className="status-pill">
              <span className={`status-dot ${connection.status === 'offline' ? 'offline' : ''}`} />
              <span>
                {connection.status === 'offline'
                  ? 'Offline'
                  : connection.mode === 'simulator'
                    ? 'Simulador'
                    : 'Ligado'}
              </span>
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              title="Alternar tema (OLED Escuro / Claro / Dormir)"
              aria-label="Alternar tema"
            >
              {theme === 'light' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>

        {/* Alertas críticos ou avisos ativos */}
        {alerts.length > 0 && (
          <section aria-label="Alertas ativos" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {alerts.map((alert) => (
              <div key={alert.id} className={`alert-banner ${alert.severity}`} role="alert">
                {alert.severity === 'critical' ? (
                  <ShieldAlert size={20} color="var(--semantic-danger)" style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <AlertTriangle size={20} color="var(--semantic-warn)" style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <div>
                  <strong style={{ display: 'block', fontSize: 14 }}>{alert.title}</strong>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{alert.message}</span>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ==================== TAB: INÍCIO ==================== */}
        {tab === 'home' && (
          <>
            <section className="now-brief" aria-label="Resumo Now Brief">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-samsung)' }}>
                  NOW BRIEF · RESUMO EM TEMPO REAL
                </span>
                <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Ext. {environment.outsideTempC.toFixed(1)}°C · Hum. {environment.cabinHumidityPercent}%
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>
                Bateria de célula a <strong className="oneui-num">{soc}%</strong> (
                {formatMinutes(electrical.battery.estimatedMinutesLeft)}), solar a produzir{' '}
                <strong className="oneui-num">{electrical.solar.powerW}W</strong> e cabine a{' '}
                <strong className="oneui-num">{environment.cabinTempC.toFixed(1)}°C</strong>.
              </p>
              <div className="now-brief-metrics">
                <div className="metric-chip">
                  <span className="metric-chip-label">Bateria Célula</span>
                  <span className="metric-chip-val oneui-num" style={{ color: ringColor }}>
                    {soc}%
                  </span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Cabine</span>
                  <span className="metric-chip-val oneui-num">{environment.cabinTempC.toFixed(1)}°C</span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Balanço</span>
                  <span
                    className="metric-chip-val oneui-num"
                    style={{
                      color:
                        electrical.battery.powerW >= 0 ? 'var(--semantic-solar)' : 'var(--semantic-heat)'
                    }}
                  >
                    {electrical.battery.powerW >= 0 ? '+' : ''}
                    {electrical.battery.powerW}W
                  </span>
                </div>
              </div>
            </section>

            {/* Cenários Rápidos */}
            <section className="oneui-card">
              <div className="oneui-card-header">
                <div>
                  <h2 className="card-title">Cenários da Autocaravana</h2>
                  <p className="card-subtitle">Perfis inteligentes de energia e climatização</p>
                </div>
              </div>
              <div className="grid-tiles">
                <button
                  type="button"
                  className={`quick-tile ${state.activeScenario === 'sleep' ? 'active' : ''}`}
                  onClick={() => applyScenario('sleep', 'Dormir / Noite')}
                >
                  <Moon size={20} />
                  <div>
                    <div className="quick-tile-title">Dormir</div>
                    <div className="quick-tile-sub">OLED suave · 19°C</div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`quick-tile ${state.activeScenario === 'offgrid_eco' ? 'active solar' : ''}`}
                  onClick={() => applyScenario('offgrid_eco', 'Off-Grid Eco')}
                >
                  <Sun size={20} />
                  <div>
                    <div className="quick-tile-title">Off-Grid Eco</div>
                    <div className="quick-tile-sub">Poupança bateria</div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`quick-tile ${state.activeScenario === 'shore_230v' ? 'active' : ''}`}
                  onClick={() => applyScenario('shore_230v', 'Ligado a 230V')}
                >
                  <Plug size={20} />
                  <div>
                    <div className="quick-tile-title">Camping 230V</div>
                    <div className="quick-tile-sub">AC + Boiler 60°C</div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`quick-tile ${state.activeScenario === 'driving' ? 'active' : ''}`}
                  onClick={() => applyScenario('driving', 'Condução')}
                >
                  <Car size={20} />
                  <div>
                    <div className="quick-tile-title">Condução</div>
                    <div className="quick-tile-sub">Inversor & teto OFF</div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`quick-tile ${state.activeScenario === 'away_pet' ? 'active cold' : ''}`}
                  onClick={() => applyScenario('away_pet', 'Ausente / Pet')}
                >
                  <PawPrint size={20} />
                  <div>
                    <div className="quick-tile-title">Ausente / Pet</div>
                    <div className="quick-tile-sub">Ventilação segura</div>
                  </div>
                </button>
              </div>
            </section>

            {/* Atalhos diretos Frio & Calor */}
            <div className="grid-2">
              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Snowflake size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Ar Condicionado</h2>
                      <p className="card-subtitle oneui-num">
                        {cooling.ac.power
                          ? `Ligado · Alvo ${cooling.ac.targetTempC}°C (${cooling.ac.powerW}W)`
                          : 'Desligado'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cooling.ac.power}
                    aria-label="Ligar ou desligar Ar Condicionado"
                    className="oneui-switch cold"
                    onClick={() => {
                      const nextPower = !cooling.ac.power;
                      const res = controller.setAc({ power: nextPower });
                      handleResult(res, () => {
                        const forced = controller.setAc(
                          { power: nextPower },
                          { allowBatteryOverride: true, autoEnableInverter: true }
                        );
                        handleResult(forced);
                      });
                    }}
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>
                <PillSlider
                  label="Temperatura AC"
                  value={cooling.ac.targetTempC}
                  min={16}
                  max={30}
                  step={0.5}
                  unit="°C"
                  accentColor="linear-gradient(90deg, #0284c7, #38bdf8)"
                  icon={<Snowflake size={18} />}
                  onChange={(val) => handleResult(controller.setAc({ targetTempC: val }))}
                />
              </section>

              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div className="card-title-wrap">
                    <span className="card-icon heat">
                      <Flame size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Aquecimento</h2>
                      <p className="card-subtitle oneui-num">
                        {heating.heater.power
                          ? `Ativo (${heating.heater.source.toUpperCase()}) · Alvo ${heating.heater.targetTempC}°C`
                          : 'Desligado'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={heating.heater.power}
                    aria-label="Ligar ou desligar Aquecimento"
                    className="oneui-switch heat"
                    onClick={() => {
                      const nextPower = !heating.heater.power;
                      const res = controller.setHeater({ power: nextPower });
                      handleResult(res, () => {
                        handleResult(controller.setHeater({ power: nextPower }, { allowBatteryOverride: true }));
                      });
                    }}
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>
                <PillSlider
                  label="Temperatura Cabine"
                  value={heating.heater.targetTempC}
                  min={10}
                  max={28}
                  step={0.5}
                  unit="°C"
                  accentColor="linear-gradient(90deg, #ea580c, #ff6b2b)"
                  icon={<Flame size={18} />}
                  onChange={(val) => handleResult(controller.setHeater({ targetTempC: val }))}
                />
              </section>
            </div>
          </>
        )}

        {/* ==================== TAB: ENERGIA ==================== */}
        {tab === 'energy' && (
          <>
            <div className="grid-2">
              <section className="oneui-card" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <svg width="132" height="132" viewBox="0 0 132 132" aria-label={`Bateria a ${soc}%`}>
                  <circle
                    cx="66"
                    cy="66"
                    r="52"
                    fill="none"
                    stroke="var(--slider-track)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r="52"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 66 66)"
                    style={{ transition: 'stroke-dashoffset 400ms ease' }}
                  />
                  <text
                    x="66"
                    y="62"
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="26"
                    fontWeight="700"
                    className="oneui-num"
                  >
                    {soc}%
                  </text>
                  <text x="66" y="82" textAnchor="middle" fill="var(--text-secondary)" fontSize="12">
                    {electrical.battery.chemistry.toUpperCase()}
                  </text>
                </svg>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <h2 className="card-title">Bateria de Célula</h2>
                  <div className="oneui-num" style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                    {electrical.battery.voltage.toFixed(1)} V ·{' '}
                    {electrical.battery.currentA >= 0 ? '+' : ''}
                    {electrical.battery.currentA.toFixed(1)} A ·{' '}
                    <strong>
                      {electrical.battery.powerW >= 0 ? '+' : ''}
                      {electrical.battery.powerW} W
                    </strong>
                  </div>
                  <div className="oneui-num" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Temp. Bateria: {electrical.battery.temperatureC.toFixed(1)}°C · Motor:{' '}
                    {electrical.battery.starterBatteryVoltage.toFixed(1)} V
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: ringColor }}>
                    Autonomia: {formatMinutes(electrical.battery.estimatedMinutesLeft)}
                  </div>
                </div>
              </section>

              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div className="card-title-wrap">
                    <span className="card-icon solar">
                      <BatteryCharging size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Fontes de Carregamento</h2>
                      <p className="card-subtitle">Solar MPPT, Alternador e Rede 230V</p>
                    </div>
                  </div>
                </div>
                <div className="now-brief-metrics">
                  <div className="metric-chip">
                    <span className="metric-chip-label">Solar MPPT</span>
                    <span className="metric-chip-val oneui-num" style={{ color: 'var(--semantic-solar)' }}>
                      {electrical.solar.powerW}W
                    </span>
                  </div>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Alternador</span>
                    <span className="metric-chip-val oneui-num">
                      {electrical.alternator.active ? `${electrical.alternator.powerW}W` : 'OFF'}
                    </span>
                  </div>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Rede 230V</span>
                    <span className="metric-chip-val oneui-num">
                      {electrical.shorePower.connected ? `${electrical.shorePower.powerW}W` : 'Desl.'}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            <div className="grid-2">
              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div className="card-title-wrap">
                    <span className="card-icon">
                      <Power size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Inversor 230V</h2>
                      <p className="card-subtitle oneui-num">
                        Saída atual: {electrical.inverter.outputW}W · Modo {electrical.inverter.mode.toUpperCase()}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="segmented-row">
                  {(['off', 'eco', 'on'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`seg-btn ${electrical.inverter.mode === mode ? 'active' : ''}`}
                      onClick={() => {
                        if (mode === 'off' && electrical.inverter.mode !== 'off') {
                          setSheet({
                            title: 'Desligar Inversor 230V?',
                            description:
                              'Desligar o inversor corta a alimentação 230V em modo off-grid (incluindo o Ar Condicionado).',
                            confirmLabel: 'Desligar Inversor',
                            danger: true,
                            onConfirm: () => {
                              setSheet(null);
                              handleResult(controller.setInverterMode('off'));
                            }
                          });
                          return;
                        }
                        const res = controller.setInverterMode(mode);
                        handleResult(res, () => {
                          handleResult(controller.setInverterMode(mode, { allowBatteryOverride: true }));
                        });
                      }}
                    >
                      {mode === 'off' ? 'Desligado' : mode === 'eco' ? 'ECO' : 'Ligado 230V'}
                    </button>
                  ))}
                </div>
              </section>

              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div>
                    <h2 className="card-title">Circuitos 12V (Relés)</h2>
                    <p className="card-subtitle">Controlo direto estilo Quick Panel</p>
                  </div>
                </div>
                <div className="grid-tiles">
                  <button
                    type="button"
                    className={`quick-tile ${electrical.relays12v.waterPump ? 'active cold' : ''}`}
                    onClick={() => handleResult(controller.toggleRelay('waterPump'))}
                  >
                    <Droplets size={20} />
                    <span className="quick-tile-title">Bomba Água</span>
                  </button>
                  <button
                    type="button"
                    className={`quick-tile ${electrical.relays12v.cabinLights ? 'active' : ''}`}
                    onClick={() => handleResult(controller.toggleRelay('cabinLights'))}
                  >
                    <Lightbulb size={20} />
                    <span className="quick-tile-title">Iluminação</span>
                  </button>
                  <button
                    type="button"
                    className={`quick-tile ${electrical.relays12v.usbOutlets ? 'active solar' : ''}`}
                    onClick={() => handleResult(controller.toggleRelay('usbOutlets'))}
                  >
                    <Zap size={20} />
                    <span className="quick-tile-title">Tomadas USB</span>
                  </button>
                  <button
                    type="button"
                    className={`quick-tile ${electrical.relays12v.aux12v ? 'active' : ''}`}
                    onClick={() => handleResult(controller.toggleRelay('aux12v'))}
                  >
                    <Power size={20} />
                    <span className="quick-tile-title">Auxiliar 12V</span>
                  </button>
                </div>
              </section>
            </div>
          </>
        )}

        {/* ==================== TAB: CLIMA (FRIO + AQUECIMENTO) ==================== */}
        {tab === 'climate' && (
          <div className="grid-2">
            {/* Ar Condicionado */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon cold">
                    <Snowflake size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Ar Condicionado</h2>
                    <p className="card-subtitle oneui-num">
                      {cooling.ac.power ? `${cooling.ac.powerW}W · Modo ${cooling.ac.mode}` : 'Desligado'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cooling.ac.power}
                  className="oneui-switch cold"
                  onClick={() => {
                    const nextPower = !cooling.ac.power;
                    const res = controller.setAc({ power: nextPower });
                    handleResult(res, () => {
                      handleResult(
                        controller.setAc(
                          { power: nextPower },
                          { allowBatteryOverride: true, autoEnableInverter: true }
                        )
                      );
                    });
                  }}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>

              <PillSlider
                label="Setpoint Frio"
                value={cooling.ac.targetTempC}
                min={16}
                max={30}
                step={0.5}
                unit="°C"
                accentColor="linear-gradient(90deg, #0284c7, #38bdf8)"
                icon={<Snowflake size={18} />}
                onChange={(val) => handleResult(controller.setAc({ targetTempC: val }))}
              />

              <div className="segmented-row">
                {(['cool', 'dry', 'fan', 'auto'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`seg-btn cold ${cooling.ac.mode === m ? 'active' : ''}`}
                    onClick={() => handleResult(controller.setAc({ mode: m }))}
                  >
                    {m === 'cool' ? 'Frio' : m === 'dry' ? 'Desumid.' : m === 'fan' ? 'Ventilar' : 'Auto'}
                  </button>
                ))}
              </div>
            </section>

            {/* Aquecimento Estacionário */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon heat">
                    <Flame size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Aquecimento Estacionário</h2>
                    <p className="card-subtitle oneui-num">
                      {heating.heater.power
                        ? `${heating.heater.source.toUpperCase()} · ${heating.heater.powerW}W elétricos`
                        : 'Desligado'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={heating.heater.power}
                  className="oneui-switch heat"
                  onClick={() => {
                    const nextPower = !heating.heater.power;
                    const res = controller.setHeater({ power: nextPower });
                    handleResult(res, () => {
                      handleResult(controller.setHeater({ power: nextPower }, { allowBatteryOverride: true }));
                    });
                  }}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>

              <PillSlider
                label="Setpoint Calor"
                value={heating.heater.targetTempC}
                min={10}
                max={28}
                step={0.5}
                unit="°C"
                accentColor="linear-gradient(90deg, #ea580c, #ff6b2b)"
                icon={<Flame size={18} />}
                onChange={(val) => handleResult(controller.setHeater({ targetTempC: val }))}
              />

              <div className="segmented-row">
                {(['diesel', 'gas', 'electric', 'mix'] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    className={`seg-btn heat ${heating.heater.source === src ? 'active' : ''}`}
                    onClick={() => {
                      const res = controller.setHeater({ source: src });
                      handleResult(res, () => {
                        handleResult(controller.setHeater({ source: src }, { allowBatteryOverride: true }));
                      });
                    }}
                  >
                    {src === 'diesel' ? 'Diesel' : src === 'gas' ? 'Gás' : src === 'electric' ? 'Elétrico' : 'Mix'}
                  </button>
                ))}
              </div>
            </section>

            {/* Frigorífico 12V */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon cold">
                    <Thermometer size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Frigorífico 12V</h2>
                    <p className="card-subtitle oneui-num">
                      Frig. {cooling.fridge.fridgeTempC.toFixed(1)}°C · Cong.{' '}
                      {cooling.fridge.freezerTempC.toFixed(1)}°C ({cooling.fridge.powerW}W)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cooling.fridge.power}
                  className="oneui-switch cold"
                  onClick={() => {
                    if (cooling.fridge.power) {
                      setSheet({
                        title: 'Desligar Frigorífico 12V?',
                        description: 'Os alimentos podem estragar-se se o frigorífico ficar desligado.',
                        confirmLabel: 'Desligar',
                        danger: true,
                        onConfirm: () => {
                          setSheet(null);
                          handleResult(controller.setFridge({ power: false }));
                        }
                      });
                      return;
                    }
                    handleResult(controller.setFridge({ power: true }));
                  }}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>
              <div className="segmented-row">
                {(['normal', 'eco', 'night', 'boost'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`seg-btn cold ${cooling.fridge.mode === m ? 'active' : ''}`}
                    onClick={() => handleResult(controller.setFridge({ mode: m, power: true }))}
                  >
                    {m === 'normal' ? 'Normal' : m === 'eco' ? 'Eco' : m === 'night' ? 'Noite' : 'Boost'}
                  </button>
                ))}
              </div>
            </section>

            {/* Ventoinha de Teto + Boiler */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon cold">
                    <Fan size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Ventoinha de Teto</h2>
                    <p className="card-subtitle oneui-num">
                      {cooling.roofFan.power
                        ? `${cooling.roofFan.direction === 'out' ? 'Extração' : 'Insuflação'} · ${cooling.roofFan.speedPercent}%`
                        : 'Desligada'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cooling.roofFan.power}
                  className="oneui-switch cold"
                  onClick={() => handleResult(controller.setRoofFan({ power: !cooling.roofFan.power }))}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>

              <PillSlider
                label="Velocidade Ventoinha"
                value={cooling.roofFan.speedPercent}
                min={10}
                max={100}
                step={10}
                unit="%"
                accentColor="linear-gradient(90deg, #0381fe, #38bdf8)"
                icon={<Wind size={18} />}
                onChange={(val) => handleResult(controller.setRoofFan({ speedPercent: val, power: true }))}
              />

              <div className="segmented-row">
                <button
                  type="button"
                  className={`seg-btn cold ${cooling.roofFan.direction === 'out' ? 'active' : ''}`}
                  onClick={() => handleResult(controller.setRoofFan({ direction: 'out' }))}
                >
                  Extrair Ar
                </button>
                <button
                  type="button"
                  className={`seg-btn cold ${cooling.roofFan.direction === 'in' ? 'active' : ''}`}
                  onClick={() => handleResult(controller.setRoofFan({ direction: 'in' }))}
                >
                  Insuflar Ar
                </button>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--divider)', margin: '4px 0' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 className="card-title" style={{ fontSize: 15 }}>
                    Boiler / Água Quente
                  </h3>
                  <p className="card-subtitle oneui-num">
                    Água a {heating.boiler.waterTempC.toFixed(0)}°C · Anti-Gelo:{' '}
                    {heating.frostProtectionActive ? 'ATIVO' : 'OK'}
                  </p>
                </div>
              </div>
              <div className="segmented-row">
                {(['off', '40c', '60c', 'boost'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`seg-btn heat ${heating.boiler.mode === m ? 'active' : ''}`}
                    onClick={() => {
                      const res = controller.setBoiler({ mode: m, power: m !== 'off' });
                      handleResult(res, () => {
                        handleResult(
                          controller.setBoiler({ mode: m, power: m !== 'off' }, { allowBatteryOverride: true })
                        );
                      });
                    }}
                  >
                    {m === 'off' ? 'OFF' : m === '40c' ? '40°C' : m === '60c' ? '60°C' : 'Boost'}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB: SISTEMA ==================== */}
        {tab === 'system' && (
          <div className="grid-2">
            {/* Tema One UI 9 */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h2 className="card-title">Aparência One UI 9</h2>
                <p className="card-subtitle">Modo Escuro OLED puro recomendado para condução noturna</p>
              </div>
              <div className="segmented-row">
                <button
                  type="button"
                  className={`seg-btn ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => setTheme('dark')}
                >
                  OLED Escuro
                </button>
                <button
                  type="button"
                  className={`seg-btn ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => setTheme('light')}
                >
                  Claro Dia
                </button>
                <button
                  type="button"
                  className={`seg-btn ${theme === 'night-sleep' ? 'active' : ''}`}
                  onClick={() => setTheme('night-sleep')}
                >
                  Dormir (Sem Luz Azul)
                </button>
              </div>
            </section>

            {/* Atualizações Automáticas APK (GitHub Releases) */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="card-title">Atualizações da APK (Produção)</h2>
                  <p className="card-subtitle oneui-num">
                    Versão atual: v{appVersion.versionName} (build #{appVersion.versionCode})
                  </p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void runUpdateCheck()}
                  disabled={checkingUpdate}
                  aria-label="Verificar atualizações"
                >
                  <RefreshCw size={18} />
                </button>
              </div>

              {updateInfo?.status === 'update_available' && updateInfo.remote ? (
                <div className="alert-banner info">
                  <CheckCircle2 size={20} color="var(--accent-samsung)" style={{ flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <strong>Nova versão v{updateInfo.remote.versionName} pronta!</strong>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {updateInfo.remote.notes || 'Nova build publicada automaticamente a partir da branch main.'}
                    </span>
                    <a
                      href={updateInfo.remote.apkUrl}
                      className="oneui-btn primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textDecoration: 'none',
                        width: 'fit-content'
                      }}
                    >
                      Descarregar e Atualizar APK
                    </a>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  {checkingUpdate
                    ? 'A verificar GitHub Releases...'
                    : updateInfo?.status === 'up_to_date'
                      ? 'A aplicação está atualizada com a última versão de produção.'
                      : updateInfo?.errorMessage ?? 'Pronta para verificar atualizações via GitHub Releases.'}
                </p>
              )}
            </section>

            {/* Painel de Testes do Simulador */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h2 className="card-title">Laboratório do Simulador</h2>
                <p className="card-subtitle">Testa regras de segurança elétrica e térmica sem hardware ligado</p>
              </div>
              <div className="segmented-row">
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('low_battery');
                    showNotice('Simulação: Bateria crítica a 10% sem rede 230V.');
                  }}
                >
                  Bateria 10%
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('extreme_heat');
                    showNotice('Simulação: Calor extremo (38,5°C exterior).');
                  }}
                >
                  Calor 38,5°C
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('frost');
                    showNotice('Simulação: Geada (-2,5°C) e bateria fria.');
                  }}
                >
                  Geada -2,5°C
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('toggle_shore');
                    showNotice('Simulação: Estado da Rede 230V alternado.');
                  }}
                >
                  Alternar 230V
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('toggle_offline');
                    showNotice('Simulação: Estado Offline alternado.');
                  }}
                >
                  Alternar Offline
                </button>
                <button
                  type="button"
                  className="seg-btn active"
                  onClick={() => {
                    controller.simulateCondition('normal');
                    showNotice('Simulador reposto para valores normais.');
                  }}
                >
                  Repor Normal
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      <BottomSheet
        open={Boolean(sheet)}
        title={sheet?.title ?? ''}
        description={sheet?.description ?? ''}
        confirmLabel={sheet?.confirmLabel ?? 'Confirmar'}
        danger={sheet?.danger}
        onConfirm={() => sheet?.onConfirm()}
        onCancel={() => setSheet(null)}
      />
    </div>
  );
};
