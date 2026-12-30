export interface ReleaseManifest {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  sha256: string;
  publishedAt: string;
  notes: string;
}

export interface UpdateCheckResult {
  status: 'up_to_date' | 'update_available' | 'error';
  currentVersionCode: number;
  currentVersionName: string;
  remote?: ReleaseManifest;
  errorMessage?: string;
}

const DEFAULT_REPO = 'DelcioCorreia/hymer-project-2027';

export function getAppVersionInfo() {
  const code = Number(import.meta.env.VITE_APP_VERSION_CODE ?? 1);
  const name = String(import.meta.env.VITE_APP_VERSION_NAME ?? '1.0.0-dev');
  const repo = String(import.meta.env.VITE_GITHUB_REPO ?? DEFAULT_REPO);
  return { versionCode: Number.isFinite(code) ? code : 1, versionName: name, repo };
}

export async function checkForApkUpdate(): Promise<UpdateCheckResult> {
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
            ? 'Ainda não existe nenhuma Release APK publicada neste repositório.'
            : `Erro HTTP ${response.status} ao consultar atualizações.`
      };
    }

    const remote = (await response.json()) as ReleaseManifest;
    if (remote.versionCode > versionCode) {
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
