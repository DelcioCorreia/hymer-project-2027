# Biblioteca de Prompts — App Autocaravana One UI 9

Esta pasta contém prompts estruturados por fase para desenvolveres a aplicação passo a passo com o agente. Cada prompt ativa automaticamente as skills corretas em `.agents/skills/`.

## Ordem Recomendada

1. [`01-kickoff-arquitetura.md`](./01-kickoff-arquitetura.md) — Criar a estrutura base (Vite + TypeScript + Capacitor Android) e o motor de estado com simulador realista.
2. [`02-interface-oneui9.md`](./02-interface-oneui9.md) — Construir todos os ecrãs e componentes em estilo **Samsung One UI 9** (Início, Energia, Clima Frio/Aquecimento, Sistema e Modo Dormir OLED).
3. [`03-integracao-hardware.md`](./03-integracao-hardware.md) — Ligar a app ao hardware real da tua autocaravana (ESP32/MQTT, BLE, Victron ou Home Assistant).
4. [`04-pipeline-apk-autoupdate.md`](./04-pipeline-apk-autoupdate.md) — Configurar o GitHub Actions para compilar a APK assinada em cada subida para `main` e o módulo de atualização automática dentro da app.
5. [`05-qa-seguranca-autocaravana.md`](./05-qa-seguranca-autocaravana.md) — Validar segurança elétrica/térmica, responsividade telemóvel/tablet e o fluxo completo de atualização da APK.
