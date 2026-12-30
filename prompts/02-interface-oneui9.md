# Prompt 02 — Interface Samsung One UI 9 (Telemóvel + Tablet de Parede)

```text
Ativa as skills `oneui9-camper-design` e `camper-electrical-hvac`.

Constrói a interface completa da app da autocaravana seguindo rigorosamente o design system Samsung One UI 9 (Android 17), em português de Portugal, ligada ao `CamperController` e ao `MockAdapter`.

Requisitos obrigatórios:
1. Aplica os tokens de `tokens-oneui9.css`: Modo Escuro OLED (`#000000`) por defeito, Modo Claro suave e Modo Dormir / Noite (dimming quente sem luz azul).
2. Layout adaptativo:
   - Telemóvel retrato: Viewing Area no topo + Interaction Area em baixo + barra de navegação flutuante translúcida (Liquid Glass) com 4 separadores: Início, Energia, Clima, Sistema.
   - Tablet paisagem (ecrã fixo na parede da autocaravana): navegação lateral compacta + grelha modular de 2-3 colunas sem esticar componentes.
3. Ecrã **Início**:
   - Cartão estilo *Now Brief* com resumo da autonomia da bateria, produção solar e temperatura interior/exterior.
   - Pílulas de acesso rápido aos 5 cenários da autocaravana e estado da ligação.
4. Ecrã **Energia**:
   - Anel/cartão de bateria de célula (SoC %, V, A, W, autonomia), fluxos de Solar MPPT, Alternador e Rede 230V.
   - Controlo do Inversor 230V (OFF/ON/ECO) com confirmação em Bottom Sheet One UI 9.
   - Grelha de relés 12V estilo Quick Panel (Bomba de Água, Iluminação, Tomadas USB, Auxiliar).
5. Ecrã **Clima (Frio e Aquecimento)**:
   - Secção **Frio**: Ar Condicionado com slider pílula grosso One UI 9 para temperatura (16–30°C) e velocidade, Frigorífico 12V (Normal/Eco/Noite) e Ventoinha de Teto (insuflação/extração + slider %).
   - Secção **Aquecimento**: Aquecimento estacionário com slider pílula grosso (10–28°C), seleção de fonte (Diesel/Gás/Elétrico/Mix), Boiler de água quente (40°C/60°C/Boost) e indicador de Proteção Anti-Gelo.
   - Mostrar feedback visual claro quando o interlock térmico ou a proteção de bateria atuam.
6. Ecrã **Sistema**:
   - Alternador de tema (OLED Escuro / Claro / Dormir), controlos de teste do Simulador (forçar bateria baixa, ligar/desligar 230V, calor/frio extremo) e cartão de estado de Atualizações da App (APK).
```
