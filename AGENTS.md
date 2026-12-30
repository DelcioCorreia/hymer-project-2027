# Regras do Projeto — App Autocaravana One UI 9

Estas instruções aplicam-se a todo o repositório e definem os padrões obrigatórios para o desenvolvimento da aplicação Android (APK) de controlo elétrico, frio e aquecimento da autocaravana.

## Idioma e Comunicação
- Toda a interface (UI), mensagens de alerta, documentação, commits e respostas devem estar em **português de Portugal (PT-PT)**.
- Usar terminologia clara de autocaravanismo (ex.: *bateria de célula*, *painel solar*, *inversor*, *rede 230V*, *ar condicionado*, *aquecimento estacionário*, *água quente / boiler*, *modo noite*, *off-grid*).

## Arquitetura e Stack
- **Plataforma alvo**: APK Android otimizada para **tablet fixo na autocaravana** (paisagem) e **telemóvel Samsung Galaxy** (retrato).
- **5 Blocos Oficiais da App**:
  1. **Painel Principal**
  2. **Sistema Elétrico**
  3. **Sistema de Frio**
  4. **Sistema de Aquecimento**
  5. **Sistema de Localização**
- **Stack recomendada**: Web moderna (Vite + TypeScript) empacotada em Android nativo via **Capacitor**, com modo **Simulador** completo ativável sem hardware físico.
- **Desacoplamento obrigatório**: A UI nunca comunica diretamente com protocolos de hardware. Toda a leitura e comando passa por uma camada `HardwareAdapter` (ex.: `MockAdapter`, `MqttAdapter`, `BleAdapter`, `VictronAdapter`).

## Skills Obrigatórias do Projeto
Antes de executar tarefas nas áreas abaixo, consultar a respetiva skill em `.agents/skills/`:
1. **Interface e Design System**: `.agents/skills/oneui9-camper-design/SKILL.md`
2. **Lógica Elétrica, Frio e Aquecimento**: `.agents/skills/camper-electrical-hvac/SKILL.md`
3. **Build APK, GitHub Actions e Auto-Update**: `.agents/skills/camper-apk-github-autoupdate/SKILL.md`

## Invariantes Críticas
- **Segurança primeiro**: Nunca permitir conflito térmico (ar condicionado em modo frio e aquecimento ligados em simultâneo) e proteger sempre a bateria de célula contra descarga profunda.
- **Modo Escuro OLED real**: O modo noturno deve usar fundo `#000000` para evitar encandeamento dentro da autocaravana à noite.
- **Produção contínua (Auto-Update)**: Qualquer alteração em `main` deve manter o build Android funcional, a versão incrementada e o manifesto de atualização compatível com a APK instalada em produção.
- **Sem segredos no repositório**: Keystores Android, passwords, tokens Wi-Fi/MQTT ou chaves API nunca podem ser commitados no Git; usar GitHub Secrets e variáveis de ambiente.
