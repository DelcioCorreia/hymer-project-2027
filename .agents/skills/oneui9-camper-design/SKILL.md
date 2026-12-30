---
name: oneui9-camper-design
description: >-
  Design system e diretrizes de interface Samsung One UI 9 (Android 17) adaptados
  para a app de controlo elétrico, frio e aquecimento de uma autocaravana em
  telemóvel e tablet de parede. Usar sempre que criar, desenhar, estilizar ou
  rever ecrãs, componentes, sliders, gráficos, animações ou temas claro/escuro.
---

# Design System — Samsung One UI 9 para Autocaravana

Esta skill define a linguagem visual, ergonomia e componentes obrigatórios para que a aplicação pareça uma app nativa **Samsung One UI 9 (Android 17)** desenhada especificamente para uso dentro de uma autocaravana (em andamento, estacionada e durante a noite).

## 1. Princípios Fundamentais da One UI 9

1. **Viewing Area vs. Interaction Area (Telemóvel / Retrato)**:
   - Os **35%–40% superiores** do ecrã são a *Área de Visualização* (título grande, estado térmico/energético imediato, resumo *Now Brief* da autocaravana).
   - Os **60%–65% inferiores** são a *Área de Interação* (controlos, sliders, botões de cenário e barra de navegação inferior) para alcance confortável com uma mão.
2. **Continuidade Adaptativa (Tablet de Parede / Paisagem / DeX)**:
   - Em ecrãs largos (`>= 768px` ou modo paisagem num tablet Samsung fixo na parede), **nunca esticar** o layout de telemóvel.
   - Usar uma grelha modular de 2 ou 3 colunas inspirada no Quick Panel e no Samsung Health da One UI 9:
     - Coluna esquerda: Navegação lateral compacta ou resumo energético + cenários rápidos.
     - Área central/direita: Cartões modulares de Energia, Frio e Aquecimento com controlo direto sem necessidade de scroll excessivo.
3. **Linguagem Visual One UI 9**:
   - **Vidro Translúcido (*Liquid Glass* / Frosted Panels)**: Usar `backdrop-filter: blur(24px) saturate(160%)` com bordas subtis `1px solid` semitransparentes em barras flutuantes, folhas modais (*bottom sheets*), pílulas de estado e painéis rápidos.
   - **Cantos Super-Arredondados**: Cartões principais com `26px`–`28px` de `border-radius`; cartões internos/módulos `20px`; botões e sliders em formato **pílula total** (`9999px`).
   - **Sliders Pílula Grossos (Assinatura One UI 9)**:
     - Controlos de temperatura, velocidade de ventoinha, potência do aquecedor e brilho do painel devem usar **sliders grossos em formato pílula** (`height: 52px`–`60px` horizontais ou colunas verticais largas), com preenchimento contínuo, ícone integrado à esquerda e valor numérico legível à direita.
     - Devem suportar toque direto e arrasto suave (*pointer events*), com feedback visual imediato.
   - **Cartões Estilo *Now Brief* e Samsung Health**:
     - No topo do dashboard, incluir um cartão compacto de resumo inteligente (ex.: *"Autonomia estimada: 2d 6h · Solar a produzir 240W · Cabine a 21,5°C"*).
     - Gráficos de bateria, produção solar e histórico de temperatura com linhas suaves, gradientes subtis e anéis de progresso limpos.

## 2. Temas Claro, Escuro OLED e Modo Noite Autocaravana

Consultar os tokens completos em [tokens-oneui9.css](./references/tokens-oneui9.css).

- **Modo Escuro OLED (Padrão recomendado na autocaravana)**:
  - Fundo base: `#000000` (preto puro OLED para não iluminar a cabine à noite).
  - Cartões de superfície: `#17171A` (elevação 1) e `#222226` (elevação 2).
  - Texto primário: `#FAFAFC`; secundário: `#9C9CA6`.
- **Modo Claro Suave (Dia / Luz solar forte)**:
  - Fundo base: `#F6F6F8`.
  - Cartões de superfície: `#FFFFFF` com separação suave sem sombras pesadas.
  - Texto primário: `#111114`; secundário: `#63636C`.
- **Modo "Ecrã Noturno / Dormir" (Dimming extra)**:
  - Botão de acesso rápido para reduzir brilho/contraste e mostrar apenas relógio, temperatura interior e estado de bateria em tom quente/suave, evitando luz azul à noite.

## 3. Paleta Semântica (Energia, Frio e Aquecimento)

Aplicar cores de destaque de forma contida e semântica (nunca encher o ecrã de cores saturadas):
- **Ação / One UI Accent**: `#0381FE` (Azul Samsung)
- **Frio / Ar Condicionado / Frigorífico**: `#38BDF8` (Ciano gelo) / `#0EA5E9`
- **Aquecimento / Boiler / Água Quente**: `#FF6B2B` (Laranja térmico) / `#F59E0B`
- **Energia Solar / Bateria Saudável**: `#22C55E` (Verde esmeralda)
- **Alerta / Consumo Elevado**: `#FBBF24` (Âmbar)
- **Crítico / Bateria Baixa / Falha / Anti-Gelo**: `#EF4444` (Vermelho alerta)

## 4. Ergonomia em Movimento e Acessibilidade

- **Alvos táteis mínimos**: `>= 48px`, sendo **56px–64px** o padrão para controlos principais (ligar/desligar, +/- temperatura, cenários) para uso fácil com a autocaravana estacionada ou com pouca luz.
- **Hierarquia numérica (`tabular-nums`)**: Todos os valores em tempo real (`°C`, `V`, `A`, `W`, `%`) devem usar `font-variant-numeric: tabular-nums` para não "saltarem" horizontalmente quando atualizam.
- **Confirmação em ações de alto impacto**: Desligar o inversor 230V, ativar Boost de aquecimento com bateria baixa ou desligar o frigorífico deve usar um *Bottom Sheet* One UI 9 (nunca `window.confirm` nativo do browser).
- **Feedback de estado pendente**: Quando um comando é enviado ao hardware, mostrar estado otimista suave + indicador de sincronização até confirmação do dispositivo.

## 5. Estrutura de Navegação (5 Blocos Oficiais)

Barra inferior flutuante em estilo pílula translúcida (mobile) ou rail lateral compacto (tablet paisagem) com os **5 módulos fixos**:
1. **Painel Principal** — *Now Brief*, resumo bateria/solar, temperaturas interior/exterior, localização atual resumida e cenários rápidos.
2. **Sistema Elétrico** — Bateria de célula, solar MPPT, alternador, rede 230V, inversor e disjuntores/relés 12V.
3. **Sistema de Frio** — Ar condicionado (modos, setpoint, ventoinha), frigorífico 12V/congelador e ventoinha de teto.
4. **Sistema de Aquecimento** — Aquecimento estacionário (Diesel/Gás/Elétrico/Mix), boiler/água quente e proteção anti-gelo.
5. **Sistema de Localização** — Posição GPS atual, mapa, altitude, velocidade, geofence/alerta de movimento, estado estacionado/viagem e histórico de paragens.

*Definições da app (tema, ligação ao hardware, simulador e atualizações automáticas da APK) ficam acessíveis num botão discreto no cabeçalho superior.*

## 6. Lista de Verificação Visual (Antes de dar uma vista por concluída)

- [ ] Testado em **360×800** (telemóvel Samsung retrato) e **1280×800** (tablet Galaxy Tab paisagem).
- [ ] Modo Escuro OLED (`#000000`) e Modo Claro verificados com contraste WCAG AA (`>= 4.5:1`).
- [ ] Sliders pílula One UI 9 funcionam suavemente com toque e rato.
- [ ] Todos os números em tempo real usam `tabular-nums` e unidades corretas (`°C`, `%`, `V`, `A`, `W`).
- [ ] Nenhum diálogo nativo do browser (`alert`/`confirm`) — apenas *Bottom Sheets* One UI 9.
