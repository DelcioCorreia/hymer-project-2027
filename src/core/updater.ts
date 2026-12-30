import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export interface ReleaseManifest {
  versionCode: number;
  versionName: string;
  bundleUrl?: string;
  apkUrl: string;
  sha256: string;
  publishedAt: string;
  notes: string;
}

export interface UpdateCheckResult {
  status: 'up_to_date' | 'update_available' | 'ota_applied' | 'error';
  currentVersionCode: number;
  currentVersionName: string;
  remote?: ReleaseManifest;
  errorMessage?: string;
}

const DEFAULT_REPO = 'DelcioCorreia/hymer-project-2027';
const OTA_VERSION_STORAGE_KEY = 'hymer_ota_version_code';

export function getAppVersionInfo() {
  const embeddedCode = Number(import.meta.env.VITE_APP_VERSION_CODE ?? 1);
  const storedOtaCode = Number(
    typeof window !== 'undefined' ? window.localStorage.getItem(OTA_VERSION_STORAGE_KEY) ?? 0 : 0
  );
  const versionCode = Math.max(Number.isFinite(embeddedCode) ? embeddedCode : 1, storedOtaCode);
  const versionName = String(import.meta.env.VITE_APP_VERSION_NAME ?? '1.0.1');
  const repo = String(import.meta.env.VITE_GITHUB_REPO ?? DEFAULT_REPO);
  return { versionCode, versionName, repo };
}

/**
 * Deve ser chamado logo no arranque da app para confirmar ao CapacitorUpdater
 * que o bundle atual iniciou sem erros (caso contrário faz rollback automático).
 */
export async function notifyOtaReady(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Ignorar fora do ambiente nativo
  }
}

export async function checkForApkUpdate(options?: { autoApplyOta?: boolean }): Promise<UpdateCheckResult> {
  const { versionCode, versionName, repo } = getAppVersionInfo();
  const manifestUrl = `https://github.com/${repo}/releases/latest/download/latest.json`;

  try {
    const response = await fetch(manifestUrl, { cache: 'no-store' });
    if (!response.ok) {
      return {
        status: 'error',
        currentVersionCode: versionCode,
        currentVersionName: versionName,
        errorMessage:
          response.status === 404
            ? 'Ainda não existe nenhuma Release publicada neste repositório.'
            : `Erro HTTP ${response.status} ao consultar atualizações.`
      };
    }

    const remote = (await response.json()) as ReleaseManifest;
    if (remote.versionCode > versionCode) {
      // Se estivermos na APK Android e houver bundle OTA, descarrega e aplica automaticamente sem reinstalar APK!
      if (options?.autoApplyOta && Capacitor.isNativePlatform() && remote.bundleUrl) {
        try {
          const bundle = await CapacitorUpdater.download({
            url: remote.bundleUrl,
            version: remote.versionName
          });
          window.localStorage.setItem(OTA_VERSION_STORAGE_KEY, String(remote.versionCode));
          await CapacitorUpdater.set(bundle);
          return {
            status: 'ota_applied',
            currentVersionCode: remote.versionCode,
            currentVersionName: remote.versionName,
            remote
          };
        } catch (err) {
          return {
            status: 'update_available',
            currentVersionCode: versionCode,
            currentVersionName: versionName,
            remote,
            errorMessage: err instanceof Error ? err.message : 'Falha ao aplicar OTA; usa o link da APK.'
          };
        }
      }

      return {
        status: 'update_available',
        currentVersionCode: versionCode,
        currentVersionName: versionName,
        remote
      };
    }

    return {
      status: 'up_to_date',
      currentVersionCode: versionCode,
      currentVersionName: versionName,
      remote
    };
  } catch {
    return {
      status: 'error',
      currentVersionCode: versionCode,
      currentVersionName: versionName,
      errorMessage: 'Sem ligação à internet para verificar atualizações no GitHub.'
    };
  }
}
