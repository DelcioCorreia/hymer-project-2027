# Prompt 01 — Kickoff e Arquitetura Base (Vite + Capacitor + Simulador)

```text
Ativa as skills `camper-electrical-hvac` e `camper-apk-github-autoupdate`.

Quero inicializar o projeto da app Android (APK) para a minha autocaravana usando Vite + TypeScript + Capacitor Android.

Tarefas:
1. Cria a estrutura inicial do projeto (Vite + TypeScript) pronta para empacotar em Android com Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`).
2. Implementa o modelo de estado em `src/core/state.ts` baseado no esquema da skill `camper-electrical-hvac` (sistema elétrico, frio, aquecimento, alertas e cenários).
3. Cria a interface `HardwareAdapter` e o `MockAdapter` com simulação física realista:
   - Bateria LiFePO4 (SoC %, V, A, W, autonomia estimada), solar MPPT, rede 230V e inversor.
   - Temperatura interior e exterior que evolui gradualmente conforme AC, aquecimento e ventoinha de teto.
   - Consumo elétrico dinâmico consoante os equipamentos ligados.
4. Implementa o `CamperController` com todas as regras fail-safe obrigatórias:
   - Interlock térmico (impedir AC frio + aquecimento ligados em simultâneo).
   - Proteção de bateria baixa (aviso <= 20%, bloqueio de cargas pesadas <= 12% sem rede 230V com opção de override confirmado).
   - Verificação automática de inversor ao ligar AC off-grid.
   - 5 cenários rápidos (Dormir, Off-Grid Eco, Ligado a 230V, Condução, Ausente).
5. Escreve testes unitários para as regras de segurança do `CamperController` e verifica que o build passa sem erros.
```
