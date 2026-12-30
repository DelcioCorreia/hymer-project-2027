import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  Bluetooth,
  BookmarkPlus,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  Flame,
  Fuel,
  Gauge,
  Home,
  LocateFixed,
  Lock,
  MapPin,
  Moon,
  Mountain,
  Plug,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sun,
  Thermometer,
  Wifi,
  Zap
} from 'lucide-react';
import { BottomSheet } from './components/BottomSheet';
import { PillSlider } from './components/PillSlider';
import {
  connectBleDevice,
  disconnectBleDevice,
  isNativeBleAvailable,
  scanRealBleDevices,
  type DiscoveredBleDevice
} from './adapters/bleManager';
import {
  clearPajSession,
  fetchPajLiveSnapshot,
  loadPajSession,
  loginPajPortal,
  type PajSession
} from './adapters/pajClient';
import { CamperStore } from './core/camperStore';
import { CamperController } from './core/controller';
import type { AlpicoolMode, BatteryProtectLevel, CamperState, CommandResult, ThemeMode } from './core/types';
import { checkForApkUpdate, getAppVersionInfo, notifyOtaReady, type UpdateCheckResult } from './core/updater';

type ModuleId = 'home' | 'electrical' | 'cooling' | 'heating' | 'location' | 'connections';

interface PendingSheet {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

function formatTemp(val: number | null, digits = 1): string {
  return val === null ? '--°C' : `${val.toFixed(digits)}°C`;
}

function formatMinutes(min: number): string {
  if (min < 0) return 'Sem descarga';
  const hours = Math.floor(min / 60);
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  if (days > 0) return `${days}d ${remH}h`;
  if (hours > 0) return `${hours}h ${min % 60}m`;
  return `${min} min`;
}

function buildGoogleMapsEmbedUrl(lat: number, lng: number): string {
  return `https://maps.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}&z=15&output=embed`;
}

export const App: React.FC = () => {
  const controller = useMemo(() => new CamperController(new CamperStore()), []);
  const [state, setState] = useState<CamperState>(() => controller.getState());
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<PendingSheet | null>(null);
  const [stopNameInput, setStopNameInput] = useState('');
  const [pajSession, setPajSession] = useState<PajSession | null>(() => loadPajSession());
  const [pajEmailInput, setPajEmailInput] = useState(() => loadPajSession()?.email ?? '');
  const [pajPassInput, setPajPassInput] = useState('');
  const [pajLoading, setPajLoading] = useState(false);
  const [pajError, setPajError] = useState<string | null>(null);
  const [scanningBle, setScanningBle] = useState(false);
  const [discoveredBle, setDiscoveredBle] = useState<DiscoveredBleDevice[]>([]);
  const [locatingGps, setLocatingGps] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const appVersion = useMemo(() => getAppVersionInfo(), []);

  useEffect(() => {
    void notifyOtaReady();
    return controller.subscribe(setState);
  }, [controller]);

  const syncPajNow = async (sessionToUse: PajSession, silent = false) => {
    setPajLoading(true);
    setPajError(null);
    try {
      const { session: updatedSession, snapshot } = await fetchPajLiveSnapshot(sessionToUse);
      setPajSession(updatedSession);
      controller.setPajLogin(updatedSession.email, true);
      controller.applyPajLiveSnapshot(snapshot);
      if (!silent) {
        showNotice(`PAJ GPS sincronizado: ${snapshot.deviceName}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao sincronizar com o PAJ Portal.';
      setPajError(msg);
      if (!silent) showNotice(msg);
    } finally {
      setPajLoading(false);
    }
  };

  useEffect(() => {
    if (!pajSession) return;
    controller.setPajLogin(pajSession.email, true);
    void syncPajNow(pajSession, true);
    const id = setInterval(() => {
      const latest = loadPajSession();
      if (latest) void syncPajNow(latest, true);
    }, 30_000);
    return () => clearInterval(id);
  }, [pajSession?.token]);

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
        description: `${res.notice ?? ''} Queres forçar a ativação?`,
        confirmLabel: 'Forçar ativação',
        danger: true,
        onConfirm: () => {
          setSheet(null);
          onOverride();
        }
      });
      return;
    }
    if (res.notice) showNotice(res.notice);
  };

  const runUpdateCheck = async (autoApplyOta = true) => {
    setCheckingUpdate(true);
    const res = await checkForApkUpdate({ autoApplyOta });
    setUpdateInfo(res);
    setCheckingUpdate(false);
    if (res.status === 'ota_applied' && res.remote) {
      showNotice(`Atualização OTA v${res.remote.versionName} aplicada automaticamente!`);
    } else if (res.status === 'update_available' && res.remote) {
      showNotice(`Nova versão v${res.remote.versionName} disponível!`);
    }
  };

  useEffect(() => {
    void runUpdateCheck(true);
  }, []);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : prev === 'light' ? 'night-sleep' : 'dark'));
  };

  const syncDeviceGps = () => {
    if (!('geolocation' in navigator)) {
      showNotice('GPS do dispositivo indisponível.');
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
          headingDeg: pos.coords.heading ?? undefined
        });
        showNotice('Posição GPS atualizada.');
      },
      () => {
        setLocatingGps(false);
        showNotice('Sem permissão ou sinal GPS disponível.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const copyCoordinates = async () => {
    if (state.location.lat === null || state.location.lng === null) {
      showNotice('Sem coordenadas GPS disponíveis.');
      return;
    }
    const coords = `${state.location.lat.toFixed(5)}, ${state.location.lng.toFixed(5)}`;
    try {
      await navigator.clipboard.writeText(coords);
      showNotice(`Coordenadas copiadas: ${coords}`);
    } catch {
      showNotice(`Coordenadas: ${coords}`);
    }
  };

  const triggerBleScan = async () => {
    if (!isNativeBleAvailable()) {
      showNotice('Bluetooth BLE real disponível apenas na APK Android instalada no telemóvel.');
      return;
    }
    setScanningBle(true);
    showNotice('A procurar dispositivos Bluetooth BLE à volta da Hymer...');
    try {
      const list = await scanRealBleDevices(5000);
      setDiscoveredBle(list);
      showNotice(`Procura BLE concluída: ${list.length} dispositivo(s) encontrado(s).`);
    } catch (err) {
      showNotice(
        `Erro Bluetooth: ${err instanceof Error ? err.message : 'verifica se o Bluetooth e permissões estão ativos.'}`
      );
    } finally {
      setScanningBle(false);
    }
  };

  const handleToggleBleDevice = async (devId: string, bleAddress: string, currentlyConnected: boolean) => {
    if (!isNativeBleAvailable()) {
      showNotice('Ligações Bluetooth requerem a APK instalada no telemóvel Android.');
      return;
    }
    try {
      if (currentlyConnected) {
        await disconnectBleDevice(bleAddress);
        controller.setBleDeviceConnected(devId, false, null);
        showNotice('Dispositivo Bluetooth desligado.');
      } else {
        await connectBleDevice(bleAddress);
        controller.setBleDeviceConnected(devId, true, -60);
        showNotice('Dispositivo Bluetooth ligado.');
      }
    } catch (err) {
      showNotice(
        `Falha Bluetooth: ${err instanceof Error ? err.message : 'dispositivo fora de alcance ou não emparelhado.'}`
      );
    }
  };

  const { electrical, cooling, heating, location, connectionsConfig, alerts } = state;
  const hasBatteryReading = electrical.batteries.some((b) => b.bleConnected && b.voltage > 0);
  const totalSoc = Math.round(electrical.totalSocPercent);
  const isCharging = electrical.netPowerW >= 0;
  const socColor = !hasBatteryReading
    ? 'var(--text-secondary)'
    : totalSoc <= 15
      ? 'var(--semantic-danger)'
      : totalSoc <= 25
        ? 'var(--semantic-warn)'
        : 'var(--semantic-solar)';
  const bleConnectedCount = connectionsConfig.devices.filter((d) => d.connected).length;

  const activeSources: string[] = [];
  if (electrical.renogyDcDc.solarPowerW > 0) activeSources.push(`Solar +${electrical.renogyDcDc.solarPowerW}W`);
  if (electrical.renogyDcDc.alternatorActive) activeSources.push(`Alternador +${electrical.renogyDcDc.alternatorPowerW}W`);
  if (electrical.victronCharger.shore220vConnected) activeSources.push(`220V Victron +${electrical.victronCharger.powerW}W`);

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Barra de Navegação One UI 9 — 5 Painéis Principais */}
      <nav className="floating-nav" aria-label="Navegação principal">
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
            <span className="viewing-eyebrow">Hymer Project 2027 · Autocaravana CamperTwins</span>
            <h1 className="viewing-title">
              {activeModule === 'home' && 'Painel Principal'}
              {activeModule === 'electrical' && 'Sistema Elétrico'}
              {activeModule === 'cooling' && 'Sistema de Frio'}
              {activeModule === 'heating' && 'Sistema de Aquecimento'}
              {activeModule === 'location' && 'Sistema de Localização'}
              {activeModule === 'connections' && 'Menu de Ligação'}
            </h1>
          </div>

          <div className="header-pills">
            <button
              type="button"
              className="status-pill"
              onClick={() => setActiveModule('connections')}
              style={{
                cursor: 'pointer',
                borderColor: activeModule === 'connections' ? 'var(--accent-samsung)' : 'var(--divider)',
                background: activeModule === 'connections' ? 'var(--accent-samsung)' : 'var(--bg-surface)',
                color: activeModule === 'connections' ? '#ffffff' : 'var(--text-primary)'
              }}
              title="Abrir Menu de Ligação (Bluetooth, PAJ, Permissões e APK)"
            >
              <Bluetooth size={15} />
              <span className="oneui-num">
                Ligações {bleConnectedCount}/{connectionsConfig.devices.length}
              </span>
            </button>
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

        {/* Alertas ativos */}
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
            {/* TOPO: Nível de Bateria + Consumo/Balanço em Real Time */}
            <section className="now-brief" aria-label="Bateria e Consumo em Tempo Real">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-samsung)', letterSpacing: '0.05em' }}>
                  2× REDODO 140Ah (280Ah) · TEMPO REAL
                </span>
                <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {electrical.bankVoltage > 0 ? `${electrical.bankVoltage.toFixed(1)}V` : '-- V'} ·{' '}
                  {formatMinutes(electrical.estimatedMinutesLeft)}
                </span>
              </div>

              <div className="now-brief-metrics">
                <div className="metric-chip" onClick={() => setActiveModule('electrical')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Nível de Bateria</span>
                  <span className="metric-chip-val oneui-num" style={{ color: socColor, fontSize: 26 }}>
                    {hasBatteryReading ? `${totalSoc}%` : '--%'}
                  </span>
                </div>
                <div className="metric-chip" onClick={() => setActiveModule('electrical')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Consumo Real Time</span>
                  <span
                    className="metric-chip-val oneui-num"
                    style={{
                      fontSize: 24,
                      color:
                        electrical.netPowerW === 0
                          ? 'var(--text-secondary)'
                          : isCharging
                            ? 'var(--semantic-solar)'
                            : 'var(--semantic-heat)'
                    }}
                  >
                    {electrical.netPowerW > 0 ? `+${electrical.netPowerW}W` : `${electrical.netPowerW}W`}
                  </span>
                  <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {electrical.netCurrentA > 0 ? `+${electrical.netCurrentA.toFixed(1)}` : electrical.netCurrentA.toFixed(1)} A
                  </span>
                </div>
                <div className="metric-chip" onClick={() => setActiveModule('electrical')} style={{ cursor: 'pointer' }}>
                  <span className="metric-chip-label">Cargas Ativas</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 22 }}>
                    {electrical.totalLoadW > 0 ? `-${electrical.totalLoadW}W` : '0W'}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Frio + Calor</span>
                </div>
              </div>

              <div className="segmented-row" style={{ gap: 6 }}>
                {activeSources.length > 0 ? (
                  activeSources.map((src) => (
                    <span
                      key={src}
                      className="status-pill oneui-num"
                      style={{ height: 30, fontSize: 12, borderColor: 'rgba(34,197,94,0.35)' }}
                    >
                      <span className="status-dot" />
                      {src}
                    </span>
                  ))
                ) : (
                  <span className="status-pill" style={{ height: 30, fontSize: 12, color: 'var(--text-secondary)' }}>
                    {hasBatteryReading
                      ? 'Sem geração ativa (A consumir das baterias Redodo)'
                      : 'Liga os equipamentos BLE no Menu de Ligação'}
                  </span>
                )}
              </div>
            </section>

            {/* MEIO: 3 Equipamentos de Frio + Aquecedor VEVOR (Ligado / Desligado) */}
            <section className="oneui-card">
              <div className="oneui-card-header">
                <div>
                  <h2 className="card-title">Frio e Aquecimento</h2>
                  <p className="card-subtitle">Estado em tempo real (Ligado / Desligado)</p>
                </div>
              </div>

              <div className="grid-tiles">
                <button
                  type="button"
                  className={`quick-tile ${cooling.frigorifico.power ? 'active cold' : ''}`}
                  onClick={() => handleResult(controller.setFrigorifico({ power: !cooling.frigorifico.power }))}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <Snowflake size={20} />
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {cooling.frigorifico.power ? 'LIGADO' : 'DESLIGADO'}
                    </span>
                  </div>
                  <div>
                    <div className="quick-tile-title">Frigorífico</div>
                    <div className="quick-tile-sub oneui-num">
                      {formatTemp(cooling.frigorifico.fridgeTempC)} / {formatTemp(cooling.frigorifico.freezerTempC, 0)}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className={`quick-tile ${cooling.arcaBebidas.power ? 'active cold' : ''}`}
                  onClick={() => handleResult(controller.setArcaBebidas({ power: !cooling.arcaBebidas.power }))}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <Snowflake size={20} />
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {cooling.arcaBebidas.power ? 'LIGADO' : 'DESLIGADO'}
                    </span>
                  </div>
                  <div>
                    <div className="quick-tile-title">Arca Bebidas</div>
                    <div className="quick-tile-sub oneui-num">
                      {formatTemp(cooling.arcaBebidas.currentTempC)} (Alvo {cooling.arcaBebidas.targetTempC}°C)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className={`quick-tile ${cooling.arcaCongeladora.power ? 'active cold' : ''}`}
                  onClick={() =>
                    handleResult(controller.setArcaCongeladora({ power: !cooling.arcaCongeladora.power }))
                  }
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <Snowflake size={20} />
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {cooling.arcaCongeladora.power ? 'LIGADO' : 'DESLIGADO'}
                    </span>
                  </div>
                  <div>
                    <div className="quick-tile-title">Arca Congeladora</div>
                    <div className="quick-tile-sub oneui-num">
                      {formatTemp(cooling.arcaCongeladora.currentTempC)} (Alvo {cooling.arcaCongeladora.targetTempC}°C)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className={`quick-tile ${heating.vevorHeater.power ? 'active heat' : ''}`}
                  onClick={() => {
                    const next = !heating.vevorHeater.power;
                    const res = controller.setVevorHeater({ power: next });
                    handleResult(res, () => {
                      handleResult(controller.setVevorHeater({ power: next }, { allowBatteryOverride: true }));
                    });
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <Flame size={20} />
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {heating.vevorHeater.power ? 'LIGADO' : 'DESLIGADO'}
                    </span>
                  </div>
                  <div>
                    <div className="quick-tile-title">Aquecedor VEVOR</div>
                    <div className="quick-tile-sub oneui-num">
                      {heating.vevorHeater.power
                        ? `Alvo ${heating.vevorHeater.targetTempC}°C · ${heating.vevorHeater.fuelRateLh} L/h`
                        : `Cabine ${formatTemp(state.environment.cabinTempC)}`}
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* FUNDO: Mapa da Google com localização em Real Time */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <MapPin size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Localização em Tempo Real (Google Maps)</h2>
                    <p className="card-subtitle">
                      {location.hasFix
                        ? `${location.addressLine} · ${location.statusLabel}`
                        : 'Sem sinal PAJ GPS — inicia sessão no Menu de Ligação'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="seg-btn active"
                  onClick={() => setActiveModule(location.hasFix ? 'location' : 'connections')}
                >
                  {location.hasFix ? 'PAJ GPS' : 'Ligar PAJ'}
                </button>
              </div>

              {location.hasFix && location.lat !== null && location.lng !== null ? (
                <div className="map-frame-wrap">
                  <iframe
                    title="Localização Google Maps da Autocaravana"
                    className="map-frame"
                    src={buildGoogleMapsEmbedUrl(location.lat, location.lng)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              ) : (
                <div
                  className="map-frame-wrap"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    padding: 20,
                    textAlign: 'center'
                  }}
                >
                  <MapPin size={28} color="var(--text-secondary)" />
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                    Faz login no PAJ Portal em <strong>Ligações</strong> para veres a tua autocaravana no mapa Google em tempo real.
                  </span>
                </div>
              )}
            </section>
          </>
        )}

        {/* ==================== 2. SISTEMA ELÉTRICO ==================== */}
        {activeModule === 'electrical' && (
          <>
            <div className="grid-2">
              {electrical.batteries.map((bat, idx) => {
                const batSoc = Math.round(bat.socPercent);
                const barColor = !bat.bleConnected
                  ? 'var(--text-muted)'
                  : batSoc <= 15
                    ? 'var(--semantic-danger)'
                    : batSoc <= 25
                      ? 'var(--semantic-warn)'
                      : 'var(--semantic-solar)';
                return (
                  <section key={bat.id} className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                      <div className="card-title-wrap">
                        <span className="card-icon solar">
                          <BatteryCharging size={20} />
                        </span>
                        <div>
                          <h2 className="card-title">{bat.name}</h2>
                          <p className="card-subtitle oneui-num">
                            {bat.id} · 12V {bat.capacityAh}Ah H190
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={bat.mosfetEnabled}
                        className="oneui-switch"
                        onClick={() => handleResult(controller.toggleBatteryMosfet(idx as 0 | 1))}
                      >
                        <span className="oneui-switch-thumb" />
                      </button>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong className="oneui-num" style={{ fontSize: 22, color: barColor }}>
                          {bat.bleConnected ? `${batSoc}% SOC` : '-- % SOC'}
                        </strong>
                        <span className="oneui-num" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {bat.bleConnected
                            ? `${bat.voltage.toFixed(1)}V · ${bat.currentA >= 0 ? '+' : ''}${bat.currentA.toFixed(1)}A · ${bat.temperatureC.toFixed(1)}°C`
                            : 'A aguardar Bluetooth'}
                        </span>
                      </div>
                      <div style={{ height: 12, borderRadius: 999, background: 'var(--slider-track)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${bat.bleConnected ? batSoc : 0}%`,
                            height: '100%',
                            background: barColor,
                            borderRadius: 999,
                            transition: 'width 300ms ease'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Bluetooth size={14} />
                        {bat.bleConnected ? 'Bluetooth Online' : 'Bluetooth Offline'}
                      </span>
                      <span className="oneui-num">
                        {bat.bleConnected ? `${bat.powerW >= 0 ? '+' : ''}${bat.powerW} W` : '-- W'}
                      </span>
                    </div>
                  </section>
                );
              })}
            </div>

            <div className="grid-2">
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon solar">
                      <Sun size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Renogy MPPT 50A DC-DC (BT-2)</h2>
                      <p className="card-subtitle">
                        {electrical.renogyDcDc.bleConnected ? 'BT-2 Ligado' : 'BT-2 Offline'} · Motor:{' '}
                        {electrical.renogyDcDc.starterBatteryV > 0
                          ? `${electrical.renogyDcDc.starterBatteryV.toFixed(1)}V`
                          : '-- V'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="now-brief-metrics" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Entrada Solar MPPT</span>
                    <span className="metric-chip-val oneui-num" style={{ color: 'var(--semantic-solar)' }}>
                      +{electrical.renogyDcDc.solarPowerW}W
                    </span>
                    <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {electrical.renogyDcDc.solarVoltageV}V · {electrical.renogyDcDc.solarCurrentA}A
                    </span>
                  </div>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Alternador DC-DC</span>
                    <span className="metric-chip-val oneui-num">
                      {electrical.renogyDcDc.alternatorActive ? `+${electrical.renogyDcDc.alternatorPowerW}W` : 'OFF'}
                    </span>
                    <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {electrical.renogyDcDc.alternatorCurrentA}A / 50A máx.
                    </span>
                  </div>
                </div>

                <div style={{ padding: '12px 14px', borderRadius: 18, background: 'var(--bg-surface-elevated)', fontSize: 13 }}>
                  <strong style={{ display: 'block', marginBottom: 4 }}>
                    {electrical.solarArray.panelCount}× {electrical.solarArray.panelModel} ({electrical.solarArray.totalRatedW}W pico)
                  </strong>
                  <span className="oneui-num" style={{ color: 'var(--text-secondary)' }}>
                    150W cada · Vmp {electrical.solarArray.vmpV}V · Imp {electrical.solarArray.impA}A
                  </span>
                </div>
              </section>

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon">
                      <Plug size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Victron Blue Smart IP22 30A</h2>
                      <p className="card-subtitle oneui-num">
                        {electrical.victronCharger.bleConnected ? 'BLE Ligado' : 'BLE Offline'} · Estágio:{' '}
                        {electrical.victronCharger.stage.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={electrical.victronCharger.shore220vConnected}
                    className="oneui-switch"
                    onClick={() =>
                      handleResult(
                        controller.setVictronCharger({
                          shore220vConnected: !electrical.victronCharger.shore220vConnected
                        })
                      )
                    }
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>

                <div className="now-brief-metrics" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Carga 220V</span>
                    <span className="metric-chip-val oneui-num" style={{ color: 'var(--accent-samsung)' }}>
                      +{electrical.victronCharger.powerW}W
                    </span>
                    <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {electrical.victronCharger.currentA}A / 30A máx.
                    </span>
                  </div>
                  <div className="metric-chip">
                    <span className="metric-chip-label">Modo Silencioso</span>
                    <span className="metric-chip-val" style={{ fontSize: 18 }}>
                      {electrical.victronCharger.nightMode ? 'NIGHT (15A)' : 'Normal'}
                    </span>
                  </div>
                </div>

                <div className="segmented-row">
                  {(['li-ion', 'normal', 'high', 'recondition'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`seg-btn ${electrical.victronCharger.profile === p ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setVictronCharger({ profile: p }))}
                    >
                      {p === 'li-ion' ? 'Li-ion' : p === 'normal' ? 'Normal 14.4V' : p === 'high' ? 'High 14.7V' : 'Recond.'}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`seg-btn ${electrical.victronCharger.nightMode ? 'active' : ''}`}
                    onClick={() =>
                      handleResult(controller.setVictronCharger({ nightMode: !electrical.victronCharger.nightMode }))
                    }
                  >
                    Modo Noite
                  </button>
                </div>
              </section>
            </div>
          </>
        )}

        {/* ==================== 3. SISTEMA DE FRIO (3× ALPICOOL) ==================== */}
        {activeModule === 'cooling' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon cold">
                    <Snowflake size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Frigorífico</h2>
                    <p className="card-subtitle oneui-num">
                      {cooling.frigorifico.model} · 2 Zonas ·{' '}
                      {cooling.frigorifico.bleConnected ? 'BLE Ligado' : 'BLE Offline'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cooling.frigorifico.power}
                  className="oneui-switch cold"
                  onClick={() => handleResult(controller.setFrigorifico({ power: !cooling.frigorifico.power }))}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>

              <div className="grid-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span className="metric-chip-label oneui-num">
                    Zona Frigorífico · Atual: <strong>{formatTemp(cooling.frigorifico.fridgeTempC)}</strong>
                  </span>
                  <PillSlider
                    label="Alvo Frigorífico"
                    value={cooling.frigorifico.fridgeTargetC}
                    min={0}
                    max={10}
                    step={1}
                    unit="°C"
                    accentColor="linear-gradient(90deg, #0284c7, #38bdf8)"
                    icon={<Thermometer size={18} />}
                    onChange={(val) => handleResult(controller.setFrigorifico({ fridgeTargetC: val, power: true }))}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span className="metric-chip-label oneui-num">
                    Zona Congelador · Atual: <strong>{formatTemp(cooling.frigorifico.freezerTempC)}</strong>
                  </span>
                  <PillSlider
                    label="Alvo Congelador"
                    value={cooling.frigorifico.freezerTargetC}
                    min={-20}
                    max={0}
                    step={1}
                    unit="°C"
                    accentColor="linear-gradient(90deg, #0369a1, #0ea5e9)"
                    icon={<Snowflake size={18} />}
                    onChange={(val) => handleResult(controller.setFrigorifico({ freezerTargetC: val, power: true }))}
                  />
                </div>
              </div>

              <div className="segmented-row">
                {(['eco', 'max'] as AlpicoolMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`seg-btn cold ${cooling.frigorifico.mode === m ? 'active' : ''}`}
                    onClick={() => handleResult(controller.setFrigorifico({ mode: m }))}
                  >
                    Modo {m.toUpperCase()}
                  </button>
                ))}
                {(['H', 'M', 'L'] as BatteryProtectLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`seg-btn ${cooling.frigorifico.batteryProtect === lvl ? 'active' : ''}`}
                    onClick={() => handleResult(controller.setFrigorifico({ batteryProtect: lvl }))}
                  >
                    Prot. Bat {lvl}
                  </button>
                ))}
              </div>
            </section>

            <div className="grid-2">
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Snowflake size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Arca Bebidas</h2>
                      <p className="card-subtitle oneui-num">
                        {cooling.arcaBebidas.model} · Atual {formatTemp(cooling.arcaBebidas.currentTempC)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cooling.arcaBebidas.power}
                    className="oneui-switch cold"
                    onClick={() => handleResult(controller.setArcaBebidas({ power: !cooling.arcaBebidas.power }))}
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>

                <PillSlider
                  label="Temperatura Alvo"
                  value={cooling.arcaBebidas.targetTempC}
                  min={-20}
                  max={20}
                  step={1}
                  unit="°C"
                  accentColor="linear-gradient(90deg, #0284c7, #38bdf8)"
                  icon={<Thermometer size={18} />}
                  onChange={(val) => handleResult(controller.setArcaBebidas({ targetTempC: val, power: true }))}
                />

                <div className="segmented-row">
                  {(['eco', 'max'] as AlpicoolMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn cold ${cooling.arcaBebidas.mode === m ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setArcaBebidas({ mode: m }))}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                  {(['H', 'M', 'L'] as BatteryProtectLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`seg-btn ${cooling.arcaBebidas.batteryProtect === lvl ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setArcaBebidas({ batteryProtect: lvl }))}
                    >
                      Bat {lvl}
                    </button>
                  ))}
                </div>
              </section>

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className="card-icon cold">
                      <Snowflake size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Arca Congeladora</h2>
                      <p className="card-subtitle oneui-num">
                        {cooling.arcaCongeladora.model} · Atual {formatTemp(cooling.arcaCongeladora.currentTempC)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cooling.arcaCongeladora.power}
                    className="oneui-switch cold"
                    onClick={() =>
                      handleResult(controller.setArcaCongeladora({ power: !cooling.arcaCongeladora.power }))
                    }
                  >
                    <span className="oneui-switch-thumb" />
                  </button>
                </div>

                <PillSlider
                  label="Temperatura Alvo"
                  value={cooling.arcaCongeladora.targetTempC}
                  min={-20}
                  max={20}
                  step={1}
                  unit="°C"
                  accentColor="linear-gradient(90deg, #0369a1, #38bdf8)"
                  icon={<Snowflake size={18} />}
                  onChange={(val) => handleResult(controller.setArcaCongeladora({ targetTempC: val, power: true }))}
                />

                <div className="segmented-row">
                  {(['eco', 'max'] as AlpicoolMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn cold ${cooling.arcaCongeladora.mode === m ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setArcaCongeladora({ mode: m }))}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                  {(['H', 'M', 'L'] as BatteryProtectLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`seg-btn ${cooling.arcaCongeladora.batteryProtect === lvl ? 'active' : ''}`}
                      onClick={() => handleResult(controller.setArcaCongeladora({ batteryProtect: lvl }))}
                    >
                      Bat {lvl}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ==================== 4. SISTEMA DE AQUECIMENTO (VEVOR 8kW) ==================== */}
        {activeModule === 'heating' && (
          <div className="grid-2">
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon heat">
                    <Flame size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">{heating.vevorHeater.displayName}</h2>
                    <p className="card-subtitle oneui-num">
                      {heating.vevorHeater.model} · {heating.vevorHeater.bleConnected ? 'BLE Ligado' : 'BLE Offline'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={heating.vevorHeater.power}
                  className="oneui-switch heat"
                  onClick={() => {
                    const next = !heating.vevorHeater.power;
                    const res = controller.setVevorHeater({ power: next });
                    handleResult(res, () => {
                      handleResult(controller.setVevorHeater({ power: next }, { allowBatteryOverride: true }));
                    });
                  }}
                >
                  <span className="oneui-switch-thumb" />
                </button>
              </div>

              <div className="segmented-row">
                <button
                  type="button"
                  className={`seg-btn heat ${heating.vevorHeater.controlMode === 'thermostat' ? 'active' : ''}`}
                  onClick={() => handleResult(controller.setVevorHeater({ controlMode: 'thermostat' }))}
                >
                  Modo Termóstato (°C)
                </button>
                <button
                  type="button"
                  className={`seg-btn heat ${heating.vevorHeater.controlMode === 'level' ? 'active' : ''}`}
                  onClick={() => handleResult(controller.setVevorHeater({ controlMode: 'level' }))}
                >
                  Modo Nível (1–10)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${heating.vevorHeater.altitudeMode ? 'active' : ''}`}
                  onClick={() =>
                    handleResult(controller.setVevorHeater({ altitudeMode: !heating.vevorHeater.altitudeMode }))
                  }
                >
                  Altitude {heating.vevorHeater.altitudeMode ? 'ON' : 'OFF'}
                </button>
              </div>

              {heating.vevorHeater.controlMode === 'thermostat' ? (
                <PillSlider
                  label="Temperatura Alvo Cabine"
                  value={heating.vevorHeater.targetTempC}
                  min={8}
                  max={36}
                  step={0.5}
                  unit="°C"
                  accentColor="linear-gradient(90deg, #ea580c, #ff6b2b)"
                  icon={<Flame size={18} />}
                  onChange={(val) => handleResult(controller.setVevorHeater({ targetTempC: val }))}
                />
              ) : (
                <PillSlider
                  label="Potência Queimador"
                  value={heating.vevorHeater.powerLevel}
                  min={1}
                  max={10}
                  step={1}
                  unit=" / 10"
                  accentColor="linear-gradient(90deg, #ea580c, #ff6b2b)"
                  icon={<Gauge size={18} />}
                  onChange={(val) => handleResult(controller.setVevorHeater({ powerLevel: val }))}
                />
              )}
            </section>

            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 className="card-title">Telemetria VEVOR 8kW</h2>
              <div className="now-brief-metrics">
                <div className="metric-chip">
                  <span className="metric-chip-label">Consumo Gasóleo</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 19, color: 'var(--semantic-heat)' }}>
                    {heating.vevorHeater.fuelRateLh.toFixed(2)} L/h
                  </span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Câmara</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 19 }}>
                    {formatTemp(heating.vevorHeater.chamberTempC, 0)}
                  </span>
                </div>
                <div className="metric-chip">
                  <span className="metric-chip-label">Consumo 12V</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 19 }}>
                    {heating.vevorHeater.electricalPowerW}W
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 18,
                  background: 'var(--bg-surface-elevated)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12
                }}
              >
                <Fuel size={20} color="var(--semantic-heat)" />
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Cabine: <strong className="oneui-num">{formatTemp(state.environment.cabinTempC)}</strong> · Proteção Anti-Gelo:{' '}
                  <strong>{heating.frostProtectionActive ? 'ALERTA ATIVO' : 'Normal'}</strong>.
                </span>
              </div>
            </section>
          </div>
        )}

        {/* ==================== 5. SISTEMA DE LOCALIZAÇÃO (PAJ GPS) ==================== */}
        {activeModule === 'location' && (
          <div className="grid-2">
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <MapPin size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">{location.deviceName}</h2>
                    <p className="card-subtitle">
                      {location.deviceModel} · {location.statusLabel}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {pajSession && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => void syncPajNow(pajSession, false)}
                      disabled={pajLoading}
                      title="Atualizar do PAJ Portal"
                      aria-label="Atualizar PAJ Portal"
                    >
                      <RefreshCw size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={syncDeviceGps}
                    disabled={locatingGps}
                    title="Usar GPS do telemóvel"
                    aria-label="Usar GPS do telemóvel"
                  >
                    <LocateFixed size={18} />
                  </button>
                </div>
              </div>

              {location.hasFix && location.lat !== null && location.lng !== null ? (
                <div className="map-frame-wrap">
                  <iframe
                    title="Mapa Google PAJ GPS"
                    className="map-frame"
                    src={buildGoogleMapsEmbedUrl(location.lat, location.lng)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              ) : (
                <div
                  className="map-frame-wrap"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    padding: 20,
                    textAlign: 'center'
                  }}
                >
                  <MapPin size={28} color="var(--text-secondary)" />
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                    Sem posição PAJ carregada. Inicia sessão no Menu de Ligação.
                  </span>
                  <button type="button" className="seg-btn active" onClick={() => setActiveModule('connections')}>
                    Ir para Login PAJ Portal
                  </button>
                </div>
              )}

              <div className="now-brief-metrics">
                <div className="metric-chip">
                  <span className="metric-chip-label">Voltagem PAJ</span>
                  <span className="metric-chip-val oneui-num" style={{ fontSize: 18 }}>
                    {location.trackerBatteryV > 0 ? `${location.trackerBatteryV.toFixed(1)} V` : '-- V'}
                  </span>
                </div>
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
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--text-primary)' }}>
                  {location.addressLine} {location.postalCity ? `· ${location.postalCity}` : ''}
                </strong>
                <br />
                {location.parkedSinceLabel}
              </div>

              {location.lat !== null && location.lng !== null && (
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
              )}
            </section>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                  <div className="card-title-wrap">
                    <span className={`card-icon ${location.geofence.breached ? 'heat' : 'solar'}`}>
                      <Compass size={20} />
                    </span>
                    <div>
                      <h2 className="card-title">Geofence & Alarmes PAJ</h2>
                      <p className="card-subtitle oneui-num">
                        {location.geofence.enabled
                          ? `Raio ${location.geofence.radiusM}m · Distância ${location.geofence.distanceFromAnchorM}m`
                          : 'Perímetro desativado'}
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
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {location.alarms.length > 0 ? (
                    location.alarms.map((al) => (
                      <div key={al.id} className="stop-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Bell size={16} color="var(--semantic-heat)" />
                          <div>
                            <strong style={{ display: 'block', fontSize: 13 }}>{al.label}</strong>
                            <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {al.timestampLabel}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      Sem alarmes registados no PAJ Portal.
                    </span>
                  )}
                </div>
              </section>

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <Mountain size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Paragens Guardadas</h2>
                    <p className="card-subtitle">Guarda a posição GPS atual da Hymer</p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="oneui-input"
                    placeholder="Nome da paragem..."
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

        {/* ==================== 6. MENU DE LIGAÇÃO (BLUETOOTH + PAJ + PERMISSÕES + APK) ==================== */}
        {activeModule === 'connections' && (
          <div className="grid-2">
            {/* Dispositivos Bluetooth BLE */}
            <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="oneui-card-header" style={{ marginBottom: 0 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <Bluetooth size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Ligações Bluetooth (BLE)</h2>
                    <p className="card-subtitle oneui-num">
                      {bleConnectedCount} de {connectionsConfig.devices.length} equipamentos ligados
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="seg-btn active"
                  onClick={() => void triggerBleScan()}
                  disabled={scanningBle}
                >
                  {scanningBle ? 'A procurar...' : 'Procurar BLE'}
                </button>
              </div>

              {discoveredBle.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="metric-chip-label">Dispositivos BLE encontrados ({discoveredBle.length})</span>
                  {discoveredBle.slice(0, 8).map((d) => (
                    <div key={d.deviceId} className="stop-row">
                      <div>
                        <strong style={{ display: 'block', fontSize: 13 }}>{d.name}</strong>
                        <span className="oneui-num" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {d.deviceId} · {d.rssi} dBm
                        </span>
                      </div>
                      <button
                        type="button"
                        className="seg-btn"
                        onClick={() => void handleToggleBleDevice(d.deviceId, d.deviceId, false)}
                      >
                        Ligar
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {connectionsConfig.devices.map((dev) => (
                  <div key={dev.id} className="stop-row">
                    <div>
                      <strong style={{ display: 'block', fontSize: 14 }}>{dev.name}</strong>
                      <span className="oneui-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {dev.brand} · {dev.bleId} · {dev.connected && dev.rssi ? `${dev.rssi} dBm` : 'Desligado'}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={dev.connected}
                      className="oneui-switch"
                      onClick={() => void handleToggleBleDevice(dev.id, dev.bleId, dev.connected)}
                    >
                      <span className="oneui-switch-thumb" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Login PAJ Portal + Permissões + Tema + Auto-Update APK */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-title-wrap">
                  <span className="card-icon">
                    <Lock size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Login PAJ GPS Portal</h2>
                    <p className="card-subtitle">
                      {pajSession
                        ? `Ligado como ${pajSession.email}${pajSession.deviceName ? ` · ${pajSession.deviceName}` : ''}`
                        : 'Usa o mesmo email e palavra-passe do v2.finder-portal.com'}
                    </p>
                  </div>
                </div>
                <input
                  type="email"
                  className="oneui-input"
                  placeholder="Email da conta PAJ Portal"
                  value={pajEmailInput}
                  onChange={(e) => setPajEmailInput(e.target.value)}
                />
                <input
                  type="password"
                  className="oneui-input"
                  placeholder="Palavra-passe PAJ Portal"
                  value={pajPassInput}
                  onChange={(e) => setPajPassInput(e.target.value)}
                />
                {pajError && (
                  <div className="alert-banner critical" role="alert" style={{ padding: '10px 14px' }}>
                    <span style={{ fontSize: 13 }}>{pajError}</span>
                  </div>
                )}
                <div className="segmented-row">
                  <button
                    type="button"
                    className="seg-btn active"
                    disabled={pajLoading}
                    onClick={async () => {
                      setPajLoading(true);
                      setPajError(null);
                      try {
                        const session = await loginPajPortal(pajEmailInput, pajPassInput);
                        setPajPassInput('');
                        setPajSession(session);
                        await syncPajNow(session, false);
                      } catch (err) {
                        const msg = err instanceof Error ? err.message : 'Falha na autenticação PAJ Portal.';
                        setPajError(msg);
                        showNotice(msg);
                      } finally {
                        setPajLoading(false);
                      }
                    }}
                  >
                    {pajLoading ? 'A ligar ao PAJ...' : 'Ligar PAJ Portal'}
                  </button>
                  {pajSession && (
                    <>
                      <button
                        type="button"
                        className="seg-btn"
                        disabled={pajLoading}
                        onClick={() => void syncPajNow(pajSession, false)}
                      >
                        Atualizar GPS
                      </button>
                      <button
                        type="button"
                        className="seg-btn"
                        onClick={() => {
                          clearPajSession();
                          setPajSession(null);
                          setPajError(null);
                          controller.setPajLogin('', false);
                          showNotice('Sessão PAJ Portal terminada.');
                        }}
                      >
                        Terminar Sessão
                      </button>
                    </>
                  )}
                </div>
              </section>

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-title-wrap">
                  <span className="card-icon solar">
                    <ShieldCheck size={20} />
                  </span>
                  <div>
                    <h2 className="card-title">Autorizações Android & Atualizações OTA</h2>
                    <p className="card-subtitle oneui-num">
                      Versão v{appVersion.versionName} (build #{appVersion.versionCode})
                    </p>
                  </div>
                </div>

                <div className="segmented-row">
                  <span className="status-pill" style={{ fontSize: 12 }}>
                    <Bluetooth size={14} /> Bluetooth: OK
                  </span>
                  <span className="status-pill" style={{ fontSize: 12 }}>
                    <Wifi size={14} /> GPS / Rede: OK
                  </span>
                  <span className="status-pill" style={{ fontSize: 12 }}>
                    <Power size={14} /> OTA Ativo
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {checkingUpdate
                      ? 'A verificar GitHub Releases...'
                      : updateInfo?.status === 'update_available' && updateInfo.remote
                        ? `Nova versão v${updateInfo.remote.versionName} pronta!`
                        : updateInfo?.status === 'up_to_date'
                          ? 'App atualizada com produção.'
                          : updateInfo?.errorMessage ?? 'Pronta para verificar atualizações.'}
                  </span>
                  <button
                    type="button"
                    className="seg-btn"
                    onClick={() => void runUpdateCheck(true)}
                    disabled={checkingUpdate}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <RefreshCw size={14} />
                    <span>Verificar</span>
                  </button>
                </div>

                {updateInfo?.status === 'update_available' && updateInfo.remote && (
                  <a
                    href={updateInfo.remote.apkUrl}
                    className="oneui-btn primary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      textDecoration: 'none'
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <span>Descarregar APK</span>
                  </a>
                )}
              </section>

              <section className="oneui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 className="card-title">Tema Samsung One UI 9</h2>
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
                    Modo Dormir
                  </button>
                </div>
              </section>
            </div>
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
