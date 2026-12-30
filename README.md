# Hymer Project 2027 — App One UI 9 para Autocaravana

Aplicação Android (APK) com interface inspirada na **Samsung One UI 9 (Android 17)** para controlo do **sistema elétrico, frio e aquecimento** da autocaravana, com build automático de APK e atualização contínua via **GitHub Releases**.

## Funcionalidades Implementadas

- **Interface Samsung One UI 9**:
  - Modo Escuro **OLED puro (`#000000`)**, Modo Claro Dia e Modo **Dormir (sem luz azul)**.
  - Layout adaptativo: *Viewing Area / Interaction Area* com barra flutuante *Liquid Glass* em telemóvel e grelha multi-coluna com rail lateral em tablet de parede.
  - **Sliders pílula grossos** One UI 9, cartões *Now Brief* e *Bottom Sheets* de confirmação.
- **Sistema Elétrico, Frio e Aquecimento**:
  - Bateria de célula LiFePO4/AGM (SoC %, V, A, W, autonomia, temperatura), Solar MPPT, Alternador, Rede 230V, Inversor 230V e relés 12V.
  - Ar Condicionado, Frigorífico 12V, Ventoinha de Teto, Aquecimento Estacionário (Diesel/Gás/Elétrico/Mix), Boiler de Água Quente e Anti-Gelo.
  - **Regras *Fail-Safe***: Interlock térmico (impede AC frio + aquecimento em simultâneo), proteção de bateria crítica (`<= 12%`), exigência de inversor em off-grid e bloqueio offline (`> 15s`).
  - **Simulador integrado** com laboratório de testes (bateria 10%, calor extremo, geada, 230V e offline).
- **Skills e Prompts no Repositório**:
  - `.agents/skills/` — Skills de design One UI 9, elétrica/HVAC e pipeline APK.
  - `prompts/` — Biblioteca de 5 prompts por fase para evoluir o projeto.

## Desenvolvimento Local

```bash
npm install
npm test
npm run dev
```

## Build Automático da APK e Auto-Update em Produção

Cada `push` na branch `main` dispara o workflow `.github/workflows/release-apk.yml`, que:
1. Executa os testes (`npm test`) e o build web (`npm run build`).
2. Gera a APK Android (`hymer-project-2027.apk`) e o manifesto `latest.json` com `versionCode`, `versionName` e `sha256`.
3. Publica uma nova **GitHub Release (`latest`)** detetada automaticamente pela app em **Sistema > Atualizações da APK**.

### Configurar Assinatura Release (uma única vez)

Para que o Android permita atualizar a APK por cima sem desinstalar, gera uma keystore uma única vez e guarda os 4 segredos em **Settings > Secrets and variables > Actions** no GitHub:

```bash
keytool -genkey -v -keystore hymer-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias hymer
base64 -w 0 hymer-release.jks
```

Secrets no GitHub:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS` (ex.: `hymer`)
- `ANDROID_KEY_PASSWORD`

*(Enquanto os 4 Secrets não forem adicionados, o workflow gera automaticamente uma APK Debug funcional em cada push para `main`.)*
