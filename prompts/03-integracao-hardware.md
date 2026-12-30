# Prompt 03 — Integração com Hardware Real da Autocaravana

```text
Ativa a skill `camper-electrical-hvac`.

Quero adicionar um adaptador real de hardware mantendo o `MockAdapter` disponível para testes e demonstração.

Equipamento que tenho na autocaravana:
- Sistema elétrico / Bateria: [PREENCHER: ex. Victron Cerbo GX via MQTT / SmartShunt BLE / ESP32]
- Frio (AC / Frigorífico / Ventoinha): [PREENCHER: ex. Relés ESP32 / Dometic / MaxxFan / Home Assistant]
- Aquecimento / Boiler: [PREENCHER: ex. Truma iNet / Autoterm / Aquecedor Diesel ESP32 / Home Assistant]
- Protocolo preferido: [PREENCHER: ex. MQTT na rede Wi-Fi da autocaravana / WebSocket / BLE]

Tarefas:
1. Implementa o novo `HardwareAdapter` em `src/adapters/` respeitando a mesma interface do `MockAdapter`.
2. Cria um ecrã de configuração de ligação em **Sistema > Ligação ao Hardware** (endereço do broker/dispositivo, porta, credenciais guardadas apenas localmente no dispositivo, botão "Testar ligação" e alternador Simulador vs. Real).
3. Implementa reconexão automática com backoff exponencial e deteção de estado `offline` após 15 segundos sem telemetria.
4. Garante que todas as regras fail-safe do `CamperController` continuam a validar cada comando antes de ser enviado ao hardware.
```
