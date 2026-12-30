---
name: camper-electrical-hvac
description: >-
  Arquitetura de domínio, modelo de dados, regras de segurança elétrica/térmica
  e integração de hardware (Simulador, ESP32/MQTT/BLE, Victron, Home Assistant,
  Truma/Autoterm/AC/Frigorífico) para a app da autocaravana. Usar sempre que
  implementar ou alterar lógica de bateria, solar, inversor, ar condicionado,
  frigorífico, ventoinha de teto, aquecimento estacionário, boiler ou cenários.
---

# Sistema Elétrico, Frio e Aquecimento da Autocaravana

Esta skill define a arquitetura técnica, o modelo de estado e as regras de segurança (*fail-safe*) obrigatórias para controlar o sistema elétrico e climático de uma autocaravana.

## 1. Arquitetura em Camadas (Hardware Agnóstico)

Nunca acoplar a interface diretamente a BLE, MQTT ou HTTP. Seguir sempre este fluxo:

```text
UI (One UI 9) ──► CamperController (regras de segurança + interlocks)
                        │
                        ▼
                 CamperStateStore (estado reativo + histórico + alertas)
                        │
                        ▼
                 HardwareAdapter (interface única)
                   ├── MockAdapter     (simulador térmico e elétrico realista)
                   ├── MqttAdapter     (ESP32 / Victron Cerbo GX / Home Assistant)
                   ├── BleAdapter      (sensores/relés Bluetooth Low Energy)
                   └── HttpWsAdapter   (API local / WebSocket na rede Wi-Fi da caravana)
```

Consultar o esquema de tipos completo em [state-schema.ts](./references/state-schema.ts).

## 2. Domínios Funcionais

### A. Sistema Elétrico
- **Bateria de Célula (LiFePO4 / AGM)**:
  - Telemetria: `socPercent` (%), `voltage` (V), `current` (A, positivo = carga, negativo = descarga), `powerW` (W), `temperatureC` (°C), `estimatedTimeRemainingMin` (min).
  - Bateria de arranque (motor): tensão (V) apenas em leitura + alerta se `< 12.2V`.
- **Fontes de Energia**:
  - **Solar (MPPT)**: potência (W), corrente (A), estado (`off`, `bulk`, `absorption`, `float`).
  - **Alternador / DC-DC**: potência (W), estado ativo em marcha.
  - **Rede 230V (*Shore Power*)**: ligada/desligada, limite de amperagem (6A / 10A / 16A), potência de entrada (W).
- **Saídas e Cargas**:
  - **Inversor 230V**: `off | on | eco`, potência de saída (W), sobrecarga.
  - **Circuitos 12V (Relés)**: Bomba de água, Iluminação, Tomadas USB/12V, Auxiliar.

### B. Sistema de Frio
- **Ar Condicionado (AC)**:
  - Estado: `power`, `mode` (`cool | dry | fan | auto`), `targetTempC` (16–30°C), `fanSpeed` (`auto | low | mid | high | silent`), `ecoLimitW` (limite de consumo quando em bateria/inversor).
- **Frigorífico 12V / Compressor**:
  - Estado: `power`, `mode` (`normal | eco | night | boost`), `fridgeTempC`, `freezerTempC`, `doorOpenAlert`.
- **Ventoinha de Teto (ex.: MaxxFan)**:
  - Estado: `power`, `direction` (`in | out`), `speedPercent` (10–100%), `lidOpen`, `rainSensorClosed`.

### C. Sistema de Aquecimento
- **Aquecimento Estacionário (Diesel / Gás / Elétrico)**:
  - Estado: `power`, `source` (`diesel | gas | electric | mix`), `mode` (`comfort | eco | night | boost`), `targetTempC` (10–28°C), `currentPowerLevel` (1–5 ou W), `fuelOrGasWarning`.
- **Boiler / Água Quente**:
  - Estado: `power`, `targetMode` (`off | 40c | 60c | boost`), `waterTempC`.
- **Proteção Anti-Gelo (*Frost Control*)**:
  - Ativa alerta quando a temperatura interior ou da zona técnica/depósito desce abaixo de `4°C`.

### D. Sistema de Localização (GPS e Segurança)
- **Telemetria GPS**: `lat`, `lng`, `altitudeM`, `speedKmh`, `headingDeg`, `accuracyM`, `placeName`, `isMoving`, `source` (`device_gps | tracker | simulator`), `lastFixAt`.
- **Geofence / Alerta de Movimento**:
  - Permite ativar um perímetro virtual (ex.: 100m, 250m, 500m) quando estacionada. Se a autocaravana sair do raio configurado, gera alerta crítico `GEOFENCE_BREACH`.
- **Registo de Paragens / Pernoitas**:
  - Guardar a localização atual como ponto de estacionamento/pernoita e abrir diretamente no Google Maps ou copiar coordenadas.

## 3. Regras de Segurança Obrigatórias (*Fail-Safe*)

Implementar todas estas regras no `CamperController` antes de enviar qualquer comando ao `HardwareAdapter`:

1. **Interlock Térmico (Sem Conflito Frio vs. Calor)**:
   - Ligar **Ar Condicionado (modo `cool`)** deve avisar e desligar automaticamente o **Aquecimento Estacionário** (e vice-versa). Nunca permitir ambos ativos em simultâneo.
2. **Proteção de Bateria de Célula (Descarga Profunda)**:
   - **Aviso (`SoC <= 20%` ou `V <= 12.4V` LiFePO4 / `12.0V` AGM)**: Mostrar banner de alerta e sugerir modo *Off-Grid Eco*.
   - **Corte Protetor (`SoC <= 12%` ou tensão crítica, sem rede 230V)**:
     - Bloquear arranque de cargas pesadas (**AC**, **Aquecimento Elétrico**, **Inversor > 300W**, **Boiler elétrico**).
     - Manter sempre prioridade para **Frigorífico 12V** e **Aquecimento Diesel/Gás** (baixo consumo elétrico de arranque/ventoinha).
     - Permitir *override* manual apenas com confirmação explícita em *Bottom Sheet* com aviso de risco para a bateria.
3. **Gestão de Potência com Inversor**:
   - Se a rede 230V estiver desligada e o utilizador ligar o AC (230V), verificar se o **Inversor** está ligado e se a bateria suporta a carga; oferecer ligar o inversor automaticamente ou cancelar.
4. **Proteção Térmica da Bateria LiFePO4**:
   - Se `battery.temperatureC <= 2°C`, apresentar aviso de proteção de carga a frio (BMS pode bloquear carregamento solar/DC-DC).
5. **Estado de Ligação e Comandos Offline**:
   - Mostrar sempre o estado da ligação (`Ligado`, `A reconectar`, `Simulador`, `Offline`) e o tempo desde a última leitura.
   - Se `Offline > 15s`, impedir comandos cegos e avisar o utilizador.

## 4. Cenários Rápidos (*Modos da Autocaravana*)

Incluir 5 cenários pré-configurados editáveis:
- **Dormir / Noite**: Tema `night-sleep`, aquecimento/AC em modo silencioso (`19°C`), frigorífico em modo `night`, ventoinha silenciosa, inversor `off` (salvo se AC ativo).
- **Off-Grid Eco**: Inversor `off`, AC bloqueado/eco, frigorífico `eco`, aquecimento em fonte `diesel`/`gas` (não elétrico).
- **Ligado a 230V (*Camping*)**: Permite AC sem restrição de bateria, aquecimento `electric`/`mix`, boiler `60c`.
- **Condução**: Desliga inversor 230V, fecha tampa da ventoinha de teto, coloca aquecimento/AC em modo de viagem seguro.
- **Ausente / Pet Mode**: Mantém temperatura interior num intervalo seguro (ex.: `16°C–24°C`) e envia alertas se a temperatura sair da janela ou a bateria baixar de `25%`.

## 5. Requisitos do `MockAdapter` (Simulador)

O modo simulador deve permitir testar toda a app sem hardware ligado:
- Evolução física simples mas realista: temperatura interior aproxima-se gradualmente do setpoint consoante AC/aquecimento/exterior; bateria carrega com solar/230V e descarrega proporcionalmente às cargas ligadas (`W / V = A`).
- Painel de testes oculto (em *Sistema > Simulador*) para forçar cenários extremos: bateria a `10%`, falha de ligação, temperatura exterior `38°C` ou `-2°C`, ligação/desligação de rede 230V.
