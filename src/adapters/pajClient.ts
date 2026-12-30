import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { PajAlarmItem } from '../core/types';

const PAJ_BASE_URL = 'https://connect.paj-gps.de/api/v1';
const STORAGE_KEY = 'hymer_paj_session_v1';

export interface PajSession {
  email: string;
  token: string;
  refreshToken?: string;
  deviceId?: number;
  deviceName?: string;
  deviceModel?: string;
  savedAt: number;
}

export interface PajLiveSnapshot {
  deviceId: number;
  deviceName: string;
  deviceModel: string;
  lat: number;
  lng: number;
  speedKmh: number;
  altitudeM: number;
  headingDeg: number;
  trackerBatteryV?: number;
  lastFixAt: number;
  statusLabel: 'Em Espera' | 'Em Movimento';
  alarms: PajAlarmItem[];
}

interface HttpResult {
  status: number;
  data: unknown;
}

async function pajRequest(
  method: 'GET' | 'POST',
  path: string,
  options?: { token?: string; body?: Record<string, unknown> }
): Promise<HttpResult> {
  const url = `${PAJ_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.request({
      method,
      url,
      headers,
      data: options?.body,
      connectTimeout: 12000,
      readTimeout: 12000
    });
    let parsed: unknown = res.data;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        // PAJ devolve texto simples em alguns erros 200
      }
    }
    return { status: res.status, data: parsed };
  }

  const response = await fetch(url, {
    method,
    headers,
    body: options?.body ? JSON.stringify(options.body) : undefined
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // manter texto
  }
  return { status: response.status, data: parsed };
}

export function loadPajSession(): PajSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PajSession;
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function savePajSession(session: PajSession): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearPajSession(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (typeof obj.error === 'string') return obj.error;
    if (typeof obj.message === 'string') return obj.message;
  }
  return fallback;
}

export async function loginPajPortal(email: string, password: string): Promise<PajSession> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Preenche o email e a palavra-passe do PAJ Portal.');
  }

  const res = await pajRequest('POST', '/login', {
    body: { email: cleanEmail, password }
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(extractErrorMessage(res.data, `Credenciais inválidas ou erro HTTP ${res.status}.`));
  }

  const payload = res.data as { success?: { token?: string; refresh_token?: string } };
  const token = payload?.success?.token;
  if (!token) {
    throw new Error(extractErrorMessage(res.data, 'Resposta inesperada do PAJ Portal (token em falta).'));
  }

  const session: PajSession = {
    email: cleanEmail,
    token,
    refreshToken: payload.success?.refresh_token,
    savedAt: Date.now()
  };
  savePajSession(session);
  return session;
}

export async function refreshPajSession(session: PajSession): Promise<PajSession> {
  if (!session.refreshToken) {
    throw new Error('Sessão expirada. Inicia sessão novamente no PAJ Portal.');
  }
  const res = await pajRequest('POST', '/updatetoken', {
    body: { email: session.email, refresh_token: session.refreshToken }
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error('Sessão PAJ expirada. Volta a iniciar sessão.');
  }
  const payload = res.data as { success?: { token?: string; refresh_token?: string } };
  if (!payload?.success?.token) {
    throw new Error('Não foi possível renovar o token PAJ.');
  }
  const updated: PajSession = {
    ...session,
    token: payload.success.token,
    refreshToken: payload.success.refresh_token ?? session.refreshToken,
    savedAt: Date.now()
  };
  savePajSession(updated);
  return updated;
}

function formatUnixTimestamp(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

export async function fetchPajLiveSnapshot(session: PajSession): Promise<{
  session: PajSession;
  snapshot: PajLiveSnapshot;
}> {
  let activeSession = session;

  // 1. Listar dispositivos (com auto-refresh em 401)
  let devRes = await pajRequest('GET', '/device', { token: activeSession.token });
  if (devRes.status === 401 && activeSession.refreshToken) {
    activeSession = await refreshPajSession(activeSession);
    devRes = await pajRequest('GET', '/device', { token: activeSession.token });
  }
  if (devRes.status < 200 || devRes.status >= 300) {
    throw new Error(extractErrorMessage(devRes.data, `Erro ao obter dispositivos PAJ (HTTP ${devRes.status}).`));
  }

  const devPayload = devRes.data as { success?: Array<Record<string, unknown>> };
  const devices = Array.isArray(devPayload?.success) ? devPayload.success : [];
  if (devices.length === 0) {
    throw new Error('Nenhum tracker encontrado nesta conta PAJ Portal.');
  }

  const target =
    devices.find((d) => Number(d.id) === activeSession.deviceId) ??
    devices.find((d) => String(d.name ?? '').toLowerCase().includes('camper')) ??
    devices[0];

  const deviceId = Number(target.id);
  const deviceName = String(target.name ?? 'Autocaravana PAJ');
  const deviceModel = String(target.device_model ?? target.model ?? 'PAJ Vehicle Finder 4G 2.0');

  activeSession = {
    ...activeSession,
    deviceId,
    deviceName,
    deviceModel
  };
  savePajSession(activeSession);

  // 2. Última posição GPS
  const posRes = await pajRequest('GET', `/trackerdata/${deviceId}/last_points?lastPoints=1`, {
    token: activeSession.token
  });

  let point: Record<string, unknown> | undefined;
  if (posRes.status >= 200 && posRes.status < 300 && posRes.data && typeof posRes.data === 'object') {
    const pData = posRes.data as { success?: Array<Record<string, unknown>> | Record<string, unknown> };
    if (Array.isArray(pData.success)) {
      point = pData.success[0];
    } else if (pData.success && typeof pData.success === 'object') {
      point = pData.success;
    }
  }

  if (!point) {
    // Fallback endpoint oficial getalllastpositions
    const fallbackRes = await pajRequest('POST', '/trackerdata/getalllastpositions', {
      token: activeSession.token,
      body: { deviceIDs: [deviceId], fromLastPoint: true }
    });
    if (fallbackRes.status >= 200 && fallbackRes.status < 300 && fallbackRes.data && typeof fallbackRes.data === 'object') {
      const fData = fallbackRes.data as { success?: Array<Record<string, unknown>> };
      point = Array.isArray(fData.success) ? fData.success[0] : undefined;
    }
  }

  if (!point) {
    throw new Error(`Tracker "${deviceName}" encontrado, mas ainda sem pontos GPS recentes.`);
  }

  const lat = Number(point.lat ?? point.latitude);
  const lng = Number(point.lng ?? point.lon ?? point.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Coordenadas GPS inválidas devolvidas pelo PAJ Portal.');
  }

  const speedKmh = Math.round(Number(point.speed ?? 0));
  const altitudeM = Number(Number(point.height ?? point.altitude ?? 0).toFixed(1));
  const headingDeg = Math.round(Number(point.direction ?? point.heading ?? 0));
  const rawUnix = Number(point.dateunix ?? point.timestamp ?? Math.floor(Date.now() / 1000));
  const lastFixAt = rawUnix > 1e12 ? rawUnix : rawUnix * 1000;

  // Voltagem externa / bateria (alguns modelos reportam em mV ou V)
  let trackerBatteryV: number | undefined;
  const rawVolt = Number(point.volt ?? point.voltage ?? target.voltage);
  if (Number.isFinite(rawVolt) && rawVolt > 0) {
    trackerBatteryV = rawVolt > 100 ? Number((rawVolt / 1000).toFixed(1)) : Number(rawVolt.toFixed(1));
  }

  // 3. Notificações / Alarmes recentes
  const alarms: PajAlarmItem[] = [];
  try {
    const notifRes = await pajRequest('GET', `/notifications/${deviceId}`, { token: activeSession.token });
    if (notifRes.status >= 200 && notifRes.status < 300 && notifRes.data && typeof notifRes.data === 'object') {
      const nData = notifRes.data as { success?: Array<Record<string, unknown>> };
      const list = Array.isArray(nData.success) ? nData.success.slice(0, 6) : [];
      for (const item of list) {
        const msg = String(item.meldung ?? item.message ?? item.title ?? item.type ?? 'Alarme PAJ');
        const ts = Number(item.dateunix ?? item.created_at ?? Math.floor(Date.now() / 1000));
        alarms.push({
          id: String(item.id ?? `${ts}-${msg}`),
          type: msg.toLowerCase().includes('veloc') || msg.toLowerCase().includes('speed')
            ? 'speed'
            : msg.toLowerCase().includes('geo') || msg.toLowerCase().includes('radius')
              ? 'geofence'
              : 'vibration',
          label: msg,
          timestampLabel: Number.isFinite(ts) ? formatUnixTimestamp(ts > 1e12 ? Math.floor(ts / 1000) : ts) : ''
        });
      }
    }
  } catch {
    // Não bloquear posição se as notificações falharem
  }

  return {
    session: activeSession,
    snapshot: {
      deviceId,
      deviceName,
      deviceModel,
      lat,
      lng,
      speedKmh,
      altitudeM,
      headingDeg,
      trackerBatteryV,
      lastFixAt,
      statusLabel: speedKmh > 3 ? 'Em Movimento' : 'Em Espera',
      alarms
    }
  };
}
