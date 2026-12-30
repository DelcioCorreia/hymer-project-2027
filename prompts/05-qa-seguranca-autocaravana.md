# Prompt 05 — QA, Segurança Elétrica/Térmica e Verificação de Produção

```text
Ativa as skills `oneui9-camper-design`, `camper-electrical-hvac` e `camper-apk-github-autoupdate`.

Faz uma revisão completa da app antes de a instalar em produção na autocaravana:

1. **Segurança Elétrica e Térmica**:
   - Testa no Simulador: bateria a 10% sem 230V (bloqueio de AC/aquecimento elétrico + preservação do frigorífico), tentativa de ligar AC frio com aquecimento ligado (interlock), temperatura exterior a -2°C (alerta anti-gelo), perda de ligação > 15s (estado offline seguro).
2. **Qualidade Visual One UI 9**:
   - Verifica a app em viewport telemóvel (360×800) e tablet paisagem (1280×800).
   - Confirma contraste em Modo Escuro OLED (`#000000`), Modo Claro e Modo Dormir.
   - Confirma que todos os controlos principais têm área tátil >= 56px e que os sliders pílula respondem bem a toque.
3. **Pipeline de Produção e Auto-Update**:
   - Valida `npm run build`, `npx cap sync android` e a sintaxe do workflow `.github/workflows/release-apk.yml`.
   - Verifica que não existem segredos ou ficheiros `.jks` no Git (`.gitignore` atualizado).
   - Apresenta um relatório objetivo em PT-PT com o que passou e qualquer ajuste pendente.
```
