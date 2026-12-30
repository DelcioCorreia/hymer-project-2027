# Prompt 04 — Pipeline GitHub Actions (APK) + Auto-Update em Produção

```text
Ativa a skill `camper-apk-github-autoupdate`.

Quero configurar o repositório GitHub para compilar e publicar automaticamente a APK assinada em cada subida para `main`, e implementar o módulo de atualização automática dentro da app Android.

Tarefas:
1. Configura o projeto Android (`android/app/build.gradle`, `AndroidManifest.xml` e `res/xml/file_paths.xml`) para:
   - Ler `APP_VERSION_CODE`, `APP_VERSION_NAME` e assinatura Release via variáveis de ambiente.
   - Declarar permissão `REQUEST_INSTALL_PACKAGES` e `FileProvider` para instalar a nova APK descarregada.
2. Cria o workflow `.github/workflows/release-apk.yml` baseado no template da skill para compilar a app, gerar `camper-oneui9.apk` assinada, calcular `sha256`, gerar `latest.json` e publicar a GitHub Release (`latest`) a cada push em `main`.
3. Implementa o serviço `src/core/updater.ts` + ponte nativa Android (plugin Capacitor) que:
   - Verifica `latest.json` no arranque da app e a cada 6 horas (e manualmente em **Sistema > Atualizações**).
   - Compara `remote.versionCode > local.versionCode`.
   - Mostra um banner/Bottom Sheet One UI 9 com as notas da versão e barra de progresso de download.
   - Valida o SHA-256 da APK descarregada antes de abrir o instalador do Android.
4. Documenta no `README.md` os passos exatos (em PT-PT) para gerar a keystore Android uma única vez e adicionar os 4 Secrets no GitHub (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
```
