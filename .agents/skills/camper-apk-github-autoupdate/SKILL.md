---
name: camper-apk-github-autoupdate
description: >-
  Pipeline de build Android APK assinada no GitHub Actions e sistema de
  atualização automática (auto-update) em produção sempre que há subidas para a
  branch main. Usar sempre que configurar Capacitor/Android, workflows GitHub
  Actions, assinatura de APK, versionamento, GitHub Releases ou o módulo de
  auto-update dentro da aplicação.
---

# Build APK, GitHub Actions e Auto-Update em Produção

Esta skill garante que cada subida para produção (`push` na branch `main`) compila automaticamente uma nova **APK assinada**, publica-a no GitHub Releases com manifesto de versão e faz com que a aplicação instalada no tablet/telemóvel da autocaravana **detete, descarregue e atualize automaticamente**.

## 1. Arquitetura do Fluxo de Produção

```text
Push para branch main (GitHub)
   │
   ▼
GitHub Actions (.github/workflows/release-apk.yml)
   ├── 1. Calcula versão automática (versionCode = github.run_number, versionName = 1.0.<run_number>)
   ├── 2. Compila frontend (npm ci && npm run build)
   ├── 3. Sincroniza projeto Android (npx cap sync android)
   ├── 4. Compila e assina APK Release (./gradlew assembleRelease) com Keystore em Secrets
   ├── 5. Gera latest.json (versionCode, versionName, apkUrl, sha256, releaseNotes)
   └── 6. Publica GitHub Release (tag v1.0.<run_number>) com a APK + latest.json
         │
         ▼
App Android na Autocaravana (Auto-Updater)
   ├── Verifica latest.json (ou GitHub Releases API) no arranque e periodicamente
   ├── Compara remote.versionCode > local.versionCode
   ├── Descarrega a APK em segundo plano com barra de progresso One UI 9
   ├── Valida SHA-256 da APK descarregada
   └── Lança a instalação Android via FileProvider (atualiza por cima sem perder dados!)
```

## 2. Regra de Ouro da Assinatura Android (Obrigatória)

O Android **só permite atualizar uma APK por cima da existente** (mantendo definições e sem desinstalar) se a nova APK for assinada com a **exata mesma Keystore**.

1. Gerar a keystore **uma única vez** localmente (nunca fazer commit do ficheiro `.jks`):
   ```bash
   keytool -genkey -v -keystore camper-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias camper
   ```
2. Converter para Base64 para guardar no GitHub:
   ```bash
   base64 -w 0 camper-release.jks
   ```
3. Configurar os 4 **GitHub Repository Secrets** (`Settings > Secrets and variables > Actions`):
   - `ANDROID_KEYSTORE_BASE64` — conteúdo base64 do `.jks`
   - `ANDROID_KEYSTORE_PASSWORD` — password da keystore
   - `ANDROID_KEY_ALIAS` — ex.: `camper`
   - `ANDROID_KEY_PASSWORD` — password da chave

## 3. Configuração do `android/app/build.gradle`

Ler `versionCode`, `versionName` e assinatura a partir de variáveis de ambiente no CI (com fallback seguro para debug local):
- `versionCode`: `(System.getenv("APP_VERSION_CODE") ?: "1").toInteger()`
- `versionName`: `System.getenv("APP_VERSION_NAME") ?: "1.0.0-dev"`
- `signingConfigs.release`: usar `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

## 4. Workflow GitHub Actions

Usar o template completo em [release-apk-workflow.yml](./references/release-apk-workflow.yml) e colocá-lo em `.github/workflows/release-apk.yml`.
Pontos obrigatórios do workflow:
- Dispara em `push` para `main` (ignorando alterações apenas a `README.md` ou `prompts/**`).
- Usa `permissions: contents: write` para criar Releases automaticamente com `GITHUB_TOKEN`.
- Publica dois anexos na Release:
  1. `camper-oneui9.apk` (nome fixo para URL previsível `.../releases/latest/download/camper-oneui9.apk`)
  2. `latest.json` (URL previsível `.../releases/latest/download/latest.json`)

### Formato do `latest.json`
```json
{
  "versionCode": 42,
  "versionName": "1.0.42",
  "apkUrl": "https://github.com/<owner>/<repo>/releases/latest/download/camper-oneui9.apk",
  "sha256": "<hash-sha256-da-apk>",
  "publishedAt": "2026-12-30T18:00:00Z",
  "notes": "Resumo automático do commit de produção"
}
```

## 5. Módulo de Auto-Update na App Android (Capacitor)

### Permissões Android (`AndroidManifest.xml`)
- `android.permission.INTERNET`
- `android.permission.REQUEST_INSTALL_PACKAGES` (para o utilizador conceder 1 vez "Instalar apps desconhecidas" à app da autocaravana)
- Configurar `<provider>` (`androidx.core.content.FileProvider`) com `res/xml/file_paths.xml` apontando para `cache-path` / `files-path` onde a APK é descarregada.

### Comportamento do Updater na UI (One UI 9)
1. **Verificação silenciosa**: Ao abrir a app (se houver Wi-Fi/dados) e a cada 6 horas, faz `fetch` ao `latest.json` com `cache: 'no-store'`.
2. **Deteção de nova versão**: Se `remote.versionCode > local.versionCode`:
   - Mostra um cartão discreto estilo *Now Brief* ou banner One UI 9: *"Nova versão v1.0.42 disponível"*.
   - Opção configurável em **Sistema > Atualizações**: *"Descarregar automaticamente por Wi-Fi"* (ativada por defeito).
3. **Instalação segura**:
   - Valida o `sha256` antes de chamar o instalador Android.
   - Nunca interrompe o ecrã de controlo crítico nem reinicia sozinha enquanto o utilizador está a ajustar o clima; mostra um *Bottom Sheet* One UI 9 com botão **"Atualizar agora"** (ou instala automaticamente se configurado em modo quiosque/Device Owner no tablet da autocaravana).
4. **Atualização 100% silenciosa (Opcional — Tablet Dedicado)**:
   - Se o tablet da autocaravana for dedicado e configurado como *Device Owner* (via `adb shell dpm set-device-owner`), o plugin nativo pode usar `PackageInstaller` para instalar a atualização em segundo plano **sem sequer pedir clique de confirmação**. Documentar este modo como opcional avançado.

## 6. Validação da Pipeline

Antes de considerar a pipeline pronta:
- [ ] Confirmar que `npm run build` e `npx cap sync android` passam sem erros.
- [ ] Verificar que a APK gerada em Actions está assinada (`apksigner verify --print-certs`).
- [ ] Confirmar que `latest.json` está acessível publicamente (ou com token read-only se o repositório for privado).
- [ ] Testar uma subida de teste (`versionCode` N -> N+1) no dispositivo Samsung para validar o download e a atualização por cima sem perda de definições.
