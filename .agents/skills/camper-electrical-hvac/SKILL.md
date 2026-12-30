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

## 2. Inventário Real e Domínios Funcionais (Hymer Project 2027)

### A. Sistema Elétrico (Bluetooth BLE)
- **2× Baterias Redodo LiFePO4 12V 140Ah H190** (`12140BNNH19-A02320` e `12140BNNH19-A02383` — 280Ah totais): SoC % individual e agregado, tensão V, corrente A, potência W, temperatura °C, switch MOSFET e alerta de desequilíbrio (`>= 15%`).
- **Renogy MPPT 12V 50A DC-DC + Módulo Bluetooth BT-2**: Gestão conjunta de entrada Solar MPPT + Alternador do veículo (até 50A) e leitura da bateria de arranque.
- **Victron Energy Blue Smart IP22 12V 30A (1 saída, Bluetooth)**: Carregamento 220V com estágios (`Bulk`, `Absorption`, `Float`, `Storage`, `Night`) e perfis (`Li-ion`, `Normal 14.4V`, `High 14.7V`, `Recondition`).
- **3× Painéis Solares Enjoy Solar ES150-12M10**: 150W cada = **450W pico** (`Vmp 22.51V`, `Imp 6.66A`, `Voc 26.99V`).

### B. Sistema de Frio (3× Alpicool Bluetooth)
- **Frigorífico** (`Alpicool CR50-X`, 12V/24V DC, **2 zonas**: Frigorífico `0..10°C` e Congelador `-20..0°C`, modos `MAX/ECO`, proteção bateria `H/M/L`).
- **Arca Bebidas** (`Alpicool P18`, 18L, 12V/24V/220V, `-20..+20°C`).
- **Arca Congeladora** (`Alpicool GE50`, 45L, 12V/24V/220V, `-20..+20°C`).

### C. Sistema de Aquecimento (Bluetooth)
- **VEVOR Aquecedor de Ar Diesel Tudo-em-Um 12V 8 kW** (`0,16–0,62 L/h`): controlo por termóstato (°C) ou nível de potência (1–10), modo Altitude, consumo estimado em L/h, temperatura da câmara e proteção de arranque em bateria crítica.

### D. Sistema de Localização (PAJ GPS Portal)
- **PAJ Vehicle Finder 4G 2.0** (`Autocaravana CamperTwins`): posição em tempo real em Google Maps, voltagem da bateria, velocidade, altitude, morada, geofence (100m/250m/500m), histórico de paragens/rotas e alarmes (vibração/velocidade/perímetro).

### E. Menu de Ligação
- Gestão centralizada de todas as ligações Bluetooth BLE (8 dispositivos), login do PAJ GPS Portal, autorizações Android (Bluetooth, GPS, Instalar APK), tema One UI 9 e atualizações automáticas da APK.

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
