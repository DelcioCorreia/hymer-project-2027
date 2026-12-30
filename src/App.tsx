import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  BookmarkPlus,
  Car,
  CheckCircle2,
  Compass,
  Copy,
  Droplets,
  ExternalLink,
  Fan,
  Flame,
  Home,
  Lightbulb,
  LocateFixed,
  MapPin,
  Moon,
  Mountain,
  PawPrint,
  Plug,
  Power,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
  X,
  Zap
} from 'lucide-react';
import { BottomSheet } from './components/BottomSheet';
import { PillSlider } from './components/PillSlider';
import { CamperController } from './core/controller';
import { MockAdapter } from './core/mockAdapter';
import type { CamperScenarioId, CamperState, CommandResult, ThemeMode } from './core/types';
import { checkForApkUpdate, getAppVersionInfo, type UpdateCheckResult } from './core/updater';

type ModuleId = 'home' | 'electrical' | 'cooling' | 'heating' | 'location';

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

function buildOsmEmbedUrl(lat: number, lng: number): string {
  const delta = 0.015;
  const bbox = `${(lng - delta).toFixed(5)},${(lat - delta).toFixed(5)},${(lng + delta).toFixed(5)},${(lat + delta).toFixed(5)}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export const App: React.FC = () => {
  const controller = useMemo(() => new CamperController(new MockAdapter()), []);
  const [state, setState] = useState<CamperState>(() => controller.getState());
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<PendingSheet | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stopNameInput, setStopNameInput] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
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

  const syncDeviceGps = () => {
    if (!('geolocation' in navigator)) {
      showNotice('GPS do dispositivo indisponível neste ambiente.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        controller.updateLocationFromGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          altitudeM: pos.coords.altitude ?? undefined,
          speedKmh: pos.coords.speed ? pos.coords.speed * 3.6 : 0,
          headingDeg: pos.coords.heading ?? undefined,
          accuracyM: pos.coords.accuracy
        });
        showNotice('Posição GPS atualizada a partir do dispositivo.');
      },
      () => {
        setLocatingGps(false);
        showNotice('Não foi possível obter permissão/sinal GPS agora.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const copyCoordinates = async () => {
    const coords = `${state.location.lat.toFixed(5)}, ${state.location.lng.toFixed(5)}`;
    try {
      await navigator.clipboard.writeText(coords);
      showNotice(`Coordenadas copiadas: ${coords}`);
    } catch {
      showNotice(`Coordenadas: ${coords}`);
    }
  };

  const { electrical, cooling, heating, location, environment, connection, alerts } = state;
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

      {/* Navegação dos 5 Blocos Oficiais */}
      <nav className="floating-nav" aria-label="Navegação dos 5 módulos">
        <button
          type="button"
          className={`nav-item ${activeModule === 'home' ? 'active' : ''}`}
          onClick={() => setActiveModule('home')}
        >
          <Home size={19} />
          <span>Painel</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeModule === 'electrical' ? 'active solar' : ''}`}
          onClick={() => setActiveModule('electrical')}
        >
          <Zap size={19} />
          <span>Elétrico</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeModule === 'cooling' ? 'active cold' : ''}`}
          onClick={() => setActiveModule('cooling')}
        >
          <Snowflake size={19} />
          <span>Frio</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeModule === 'heating' ? 'active heat' : ''}`}
          onClick={() => setActiveModule('heating')}
        >
          <Flame size={19} />
          <span>Calor</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeModule === 'location' ? 'active' : ''}`}
          onClick={() => setActiveModule('location')}
        >
          <MapPin size={19} />
          <span>Local</span>
        </button>
      </nav>

      <main className="main-content">
        <header className="viewing-header">
          <div className="viewing-title-group">
            <span className="viewing-eyebrow">Hymer Project 2027 · One UI 9</span>
            <h1 className="viewing-title">
              {activeModule === 'home' && 'Painel Principal'}
              {activeModule === 'electrical' && 'Sistema Elétrico'}
              {activeModule === 'cooling' && 'Sistema de Frio'}
              {activeModule === 'heating' && 'Sistema de Aquecimento'}
              {activeModule === 'location' && 'Sistema de Localização'}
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
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              title="Definições, Simulador e Atualizações APK"
              aria-label="Abrir definições e atualizações"
            >
              <Settings size={19} />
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

        {/* ==================== 1. PAINEL PRINCIPAL ==================== */}
        {activeModule === 'home' && (
          <>
            <section className="now-brief" aria-label="Resumo Now Brief">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-samsung)' }}>
                  NOW BRIEF · ESTADO DA HYMER
                </span>
                <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Ext. {environment.outsideTempC.toFixed(1)}°C · Hum. {environment.cabinHumidityPercent}%
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>
                Bateria a <strong className="oneui-num">{soc}%</strong> (
                {formatMinutes(electrical.battery.estimatedMinutesLeft)}), solar{' '}
                <strong className="oneui-num">{electrical.solar.powerW}W</strong>, cabine a{' '}
                <strong className="oneui-num">{environment.cabinTempC.toFixed(1)}°C</strong> ·{' '}
                <strong>{location.placeName}</strong>.
              </p>
              <div className="now-brief-metrics">
                <div className="metric-chip" onClick={() => setActiveModule('electrical')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Bateria Célula</span>
                  <span className="metric-chip-val oneui-num" style={{ color: ringColor }}>
                    {soc}%
                  </span>
                </div>
                <div className="metric-chip" onClick={() => setActiveModule('cooling')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Cabine</span>
                  <span className="metric-chip-val oneui-num">{environment.cabinTempC.toFixed(1)}°C</span>
                </div>
                <div className="metric-chip" onClick={() => setActiveModule('location')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Geofence</span>
                  <span
                    className="metric-chip-val"
                    style={{
                      fontSize: 16,
                      color: location.geofence.breached
                        ? 'var(--semantic-danger)'
                        : location.geofence.enabled
                          ? 'var(--semantic-solar)'
                          : 'var(--text-secondary)'
                    }}
                  >
                    {location.geofence.breached ? 'ALERTA' : location.geofence.enabled ? 'Seguro' : 'OFF'}
                  </span>
                </div>
              </div>
            </section>

            {/* Cenários Rápidos */}
            <section className="oneui-card">
              <div className="oneui-card-header">
                <div>
                  <h2 className="card-title">Cenários da Autocaravana</h2>
                  <p className="card-subtitle">Perfis inteligentes de energia, frio e aquecimento</p>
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

            {/* Atalhos diretos para os outros 4 blocos */}
            <div className="grid-2">
              <section className="oneui-card">
                <div className="oneui-card-header">
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Snowflake size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Sistema de Frio</h2>
                      <p className="card-subtitle oneui-num">
                        AC: {cooling.ac.power ? `${cooling.ac.targetTempC}°C` : 'OFF'} · Frig:{' '}
                        {cooling.fridge.fridgeTempC.toFixed(1)}°C
                      </p>
                    </div>
                  </div>
                  <button type="button" className="seg-btn cold" onClick={() => setActiveModule('cooling')}>
                    Abrir
                  </button>
                </div>
                <PillSlider
                  label="Alvo Ar Condicionado"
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
                      <h2 className="card-title">Sistema de Aquecimento</h2>
                      <p className="card-subtitle oneui-num">
                        Calefação: {heating.heater.power ? `${heating.heater.targetTempC}°C` : 'OFF'} · Água:{' '}
                        {heating.boiler.waterTempC.toFixed(0)}°C
                      </p>
                    </div>
                  </div>
                  <button type="button" className="seg-btn heat" onClick={() => setActiveModule('heating')}>
                    Abrir
                  </button>
                </div>
                <PillSlider
                  label="Alvo Aquecimento"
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

        {/* ==================== 2. SISTEMA ELÉTRICO ==================== */}
        {activeModule === 'electrical' && (
          <>
            <div className="grid-2">
              <section className="oneui-card" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <svg width="132" height="132" viewBox="0 0 132 132" aria-label={`Bateria a ${soc}%`}>
                  <circle cx="66" cy="66" r="52" fill="none" stroke="var(--slider-track)" strokeWidth="12" />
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

        {/* ==================== 3. SISTEMA DE FRIO ==================== */}
        {activeModule === 'cooling' && (
          <div className="grid-2">
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon cold">
                    <Snowflake size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Ar Condicionado</h2>
                    <p className="card-subtitle oneui-num">
                      Cabine {environment.cabinTempC.toFixed(1)}°C ·{' '}
                      {cooling.ac.power ? `${cooling.ac.powerW}W` : 'Desligado'}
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
                label="Temperatura Alvo"
                value={cooling.ac.targetTempC}
                min={16}
                max={30}
                step={0.5}
                unit="°C"
                accentColor="linear-gradient(90deg, #0284c7, #38bdf8)"
                icon={<Snowflake size={18} />}
                onChange={(val) => handleResult(controller.setAc({ targetTempC: val }))}
              />

              <div>
                <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                  Modo de Operação
                </span>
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
              </div>

              <div>
                <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                  Velocidade da Ventoinha
                </span>
                <div className="segmented-row">
                  {(['silent', 'low', 'mid', 'high', 'auto'] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      className={`seg-btn cold ${cooling.ac.fanSpeed === spd ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setAc({ fanSpeed: spd }))}
                    >
                      {spd === 'silent'
                        ? 'Silêncio'
                        : spd === 'low'
                          ? 'Baixa'
                          : spd === 'mid'
                            ? 'Média'
                            : spd === 'high'
                              ? 'Alta'
                              : 'Auto'}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Thermometer size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Frigorífico 12V & Congelador</h2>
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

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Fan size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Ventoinha de Teto (MaxxFan)</h2>
                      <p className="card-subtitle oneui-num">
                        {cooling.roofFan.power
                          ? `${cooling.roofFan.direction === 'out' ? 'Extração' : 'Insuflação'} · ${cooling.roofFan.speedPercent}% (${cooling.roofFan.powerW ?? 0}W)`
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
              </section>
            </div>
          </div>
        )}

        {/* ==================== 4. SISTEMA DE AQUECIMENTO ==================== */}
        {activeModule === 'heating' && (
          <div className="grid-2">
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon heat">
                    <Flame size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Aquecimento Estacionário</h2>
                    <p className="card-subtitle oneui-num">
                      Cabine {environment.cabinTempC.toFixed(1)}°C ·{' '}
                      {heating.heater.power
                        ? `${heating.heater.source.toUpperCase()} (${heating.heater.powerW}W elétricos)`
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

              <div>
                <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                  Fonte de Energia
                </span>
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
              </div>

              <div>
                <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                  Modo de Aquecimento
                </span>
                <div className="segmented-row">
                  {(['comfort', 'eco', 'night', 'boost'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn heat ${heating.heater.mode === m ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setHeater({ mode: m }))}
                    >
                      {m === 'comfort' ? 'Conforto' : m === 'eco' ? 'Eco' : m === 'night' ? 'Noite' : 'Boost'}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon heat">
                      <Droplets size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Boiler / Água Quente</h2>
                      <p className="card-subtitle oneui-num">
                        Água atual: {heating.boiler.waterTempC.toFixed(0)}°C · Consumo: {heating.boiler.powerW}W
                      </p>
                    </div>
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
                      {m === 'off' ? 'Desligado' : m === '40c' ? '40°C Eco' : m === '60c' ? '60°C Duche' : 'Boost'}
                    </button>
                  ))}
                </div>
              </section>

              <section className="oneui-card">
                <div className="oneui-card-header" style={{ marginBottom: 8 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <ShieldCheck size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Proteção Anti-Gelo (Frost Control)</h2>
                      <p className="card-subtitle oneui-num">
                        Exterior {environment.outsideTempC.toFixed(1)}°C · Cabine {environment.cabinTempC.toFixed(1)}°C
                      </p>
                    </div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {heating.frostProtectionActive
                    ? 'Alerta ativo: temperatura abaixo do limiar de segurança. Recomenda-se manter o aquecimento ligado para proteger depósitos e válvulas.'
                    : 'Sem risco de congelamento. Monitorização automática ativa abaixo dos 4°C.'}
                </p>
              </section>
            </div>
          </div>
        )}

        {/* ==================== 5. SISTEMA DE LOCALIZAÇÃO ==================== */}
        {activeModule === 'location' && (
          <div className="grid-2">
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <MapPin size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">{location.placeName}</h2>
                    <p className="card-subtitle oneui-num">
                      {location.lat.toFixed(5)}, {location.lng.toFixed(5)} · Precisão ±{location.accuracyM}m
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={syncDeviceGps}
                  disabled={locatingGps}
                  title="Atualizar com GPS do dispositivo"
                  aria-label="Obter GPS atual"
                >
                  <LocateFixed size={18} />
                </button>
              </div>

              <div className="map-frame-wrap">
                <iframe
                  title="Mapa de localização da Hymer"
                  className="map-frame"
                  src={buildOsmEmbedUrl(location.lat, location.lng)}
                  loading="lazy"
                />
              </div>

              <div className="now-brief-metrics">
                <div className="metric-chip">
                  <span className="metric-chip-label">Velocidade</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 18 }}>
                    {location.speedKmh} km/h
                  </span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Altitude</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 18 }}>
                    {location.altitudeM} m
                  </span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Rumo</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 18 }}>
                    {location.headingDeg}°
                  </span>
                </div>
              </div>

              <div className="segmented-row">
                <a
                  href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="seg-btn active"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
                >
                  <ExternalLink size={15} />
                  <span>Abrir no Google Maps</span>
                </a>
                <button
                  type="button"
                  className="seg-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  onClick={() => void copyCoordinates()}
                >
                  <Copy size={15} />
                  <span>Copiar GPS</span>
                </button>
              </div>
            </section>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Geofence Anti-Movimento */}
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className={`card-icon ${location.geofence.breached ? 'heat' : 'solar'}`}>
                      <Compass size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Geofence (Perímetro Seguro)</h2>
                      <p className="card-subtitle oneui-num">
                        {location.geofence.enabled
                          ? `Ativo · Raio ${location.geofence.radiusM}m · Distância ${location.geofence.distanceFromAnchorM}m`
                          : 'Desativado'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={location.geofence.enabled}
                    className="oneui-switch"
                    onClick={() =>
                      handleResult(controller.setGeofence({ enabled: !location.geofence.enabled, recenter: true }))
                    }
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>

                <div className="segmented-row">
                  {([100, 250, 500] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`seg-btn ${location.geofence.radiusM === r ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setGeofence({ radiusM: r }))}
                    >
                      Raio {r}m
                    </button>
                  ))}
                  <button
                    type="button"
                    className="seg-btn"
                    onClick={() => {
                      handleResult(controller.setGeofence({ recenter: true, enabled: true }));
                      showNotice('Ponto de ancoragem Geofence centrado na posição atual.');
                    }}
                  >
                    Centrar Aqui
                  </button>
                </div>
              </section>

              {/* Paragens / Pernoitas Guardadas */}
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon">
                      <Mountain size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Paragens e Pernoitas</h2>
                      <p className="card-subtitle">Guarda os teus melhores spots da Hymer</p>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="oneui-input"
                    placeholder="Ex.: Praia da Costa Nova..."
                    value={stopNameInput}
                    onChange={(e) => setStopNameInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="seg-btn active"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => {
                      const res = controller.saveCurrentStop(stopNameInput);
                      handleResult(res);
                      if (res.ok) setStopNameInput('');
                    }}
                  >
                    <BookmarkPlus size={16} />
                    <span>Guardar</span>
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {location.savedStops.map((stop) => (
                    <div key={stop.id} className="stop-row">
                      <div>
                        <strong style={{ display: 'block', fontSize: 14 }}>{stop.name}</strong>
                        <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)} · {stop.altitudeM}m alt.
                        </span>
                      </div>
                      <a
                        href={`https://www.google.com/maps?q=${stop.lat},${stop.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="icon-btn"
                        aria-label={`Abrir ${stop.name} no Google Maps`}
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Folha de Definições, Simulador e Atualizações APK */}
      {settingsOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Definições e Atualizações"
          onClick={() => setSettingsOpen(false)}
        >
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 className="card-title" style={{ fontSize: 20 }}>
                  Definições da Hymer
                </h2>
                <p className="card-subtitle oneui-num">
                  v{appVersion.versionName} (build #{appVersion.versionCode})
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSettingsOpen(false)}
                aria-label="Fechar definições"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                Tema One UI 9
              </span>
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
                  Dormir
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>Atualizações APK (GitHub Releases)</strong>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => void runUpdateCheck()}
                  disabled={checkingUpdate}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <RefreshCw size={14} />
                  <span>{checkingUpdate ? 'A verificar...' : 'Verificar'}</span>
                </button>
              </div>

              {updateInfo?.status === 'update_available' && updateInfo.remote ? (
                <div className="alert-banner info">
                  <CheckCircle2 size={18} color="var(--accent-samsung)" style={{ flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <strong>Nova versão v{updateInfo.remote.versionName} disponível</strong>
                    <a
                      href={updateInfo.remote.apkUrl}
                      className="oneui-btn primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textDecoration: 'none',
                        minHeight: 44
                      }}
                    >
                      Descarregar APK
                    </a>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  {updateInfo?.status === 'up_to_date'
                    ? 'A aplicação está na última versão de produção.'
                    : updateInfo?.errorMessage ?? 'Pronta para verificar atualizações.'}
                </p>
              )}
            </div>

            <div>
              <span className="metric-chip-label" style={{ display: 'block', marginBottom: 8 }}>
                Laboratório do Simulador (Testes de Segurança)
              </span>
              <div className="segmented-row">
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('low_battery');
                    showNotice('Simulação: Bateria crítica a 10%.');
                  }}
                >
                  Bateria 10%
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('extreme_heat');
                    showNotice('Simulação: Calor 38,5°C.');
                  }}
                >
                  Calor 38,5°C
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('frost');
                    showNotice('Simulação: Geada -2,5°C.');
                  }}
                >
                  Geada -2,5°C
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('geofence_breach');
                    showNotice('Simulação: Alerta Geofence (movimento detetado).');
                  }}
                >
                  Testar Geofence
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('toggle_shore');
                    showNotice('Rede 230V alternada.');
                  }}
                >
                  Alternar 230V
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => {
                    controller.simulateCondition('toggle_offline');
                    showNotice('Estado Offline alternado.');
                  }}
                >
                  Offline
                </button>
                <button
                  type="button"
                  className="seg-btn active"
                  onClick={() => {
                    controller.simulateCondition('normal');
                    showNotice('Simulador reposto ao normal.');
                  }}
                >
                  Repor Normal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
