---
name: mapear-processo
description: Transforma relato, entrevista, documento ou planilha num mapa de processo em raias (hoje e futuro), com tempos, esperas, retrabalho e problemas, em página para abrir no navegador e em arquivo BPMN. Use para "mapear processo", "fluxograma", "desenhar o fluxo", "as-is", "to-be", "BPMN" ou "como esse processo funciona".
---

# Mapear processo

Entregue um mapa que quem executa olhe e diga "é isso mesmo".

Exemplo: `/mapear-processo do pedido do cliente até a nota fiscal, 4 áreas envolvidas`

## Como fazer

1. **Defina as bordas:** o que dispara o processo e o que marca o fim. Um mapa bom tem de 8 a 25 passos; maior que isso, divida em dois.
2. **Colete o caminho normal** e depois as exceções: "e quando falta material?", "e quando o cliente muda o pedido?".
3. **Separe o que foi dito do que você supôs.** Passo suposto leva `"origem": "suposto"` (fica tracejado). Dúvida vai no fim da `nota`, depois de "Confirmar:"; o mapa junta todas em "Falta confirmar".
4. **Escreva o arquivo do processo** (formato abaixo) na pasta do caso.
5. **Gere o mapa:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/mapa.mjs" <processo.json> <pasta de saída>`. Se houver erro, corrija o arquivo e rode de novo. O script não sobrescreve versões antigas.
6. **Abra e confira o desenho** antes de entregar: textos cortados, linhas confusas, raia vazia. Sem como ver a página, avise que o visual não foi conferido.
7. **Leia o mapa para a pessoa:** quanto do tempo é trabalho e quanto é espera, quantas passagens de área, onde volta e os 3 piores pontos.

## Formato do arquivo

```json
{
  "nome": "Pedido até a nota fiscal",
  "versao": "hoje",
  "data": "27/12/2026",
  "raias": [{ "id": "vendas", "nome": "Vendas" }, { "id": "pcp", "nome": "Planejamento" }],
  "passos": [
    { "id": "ini", "tipo": "inicio", "nome": "Cliente manda o pedido", "raia": "vendas" },
    { "id": "digitar", "tipo": "tarefa", "nome": "Digitar pedido no sistema", "raia": "vendas", "quem": "pessoa", "tempo_min": 12, "espera_min": 90, "origem": "medido", "sistema": "ERP", "problema": "1 em cada 10 sai com erro" },
    { "id": "ok", "tipo": "decisao", "nome": "Tem material?", "raia": "pcp" },
    { "id": "fim", "tipo": "fim", "nome": "Pedido liberado", "raia": "pcp" }
  ],
  "ligacoes": [
    { "de": "ini", "para": "digitar" },
    { "de": "digitar", "para": "ok" },
    { "de": "ok", "para": "fim", "rotulo": "Sim" },
    { "de": "ok", "para": "digitar", "rotulo": "Não" }
  ]
}
```

- `versao`: `hoje` ou `futuro`. `tipo`: `inicio`, `tarefa`, `decisao`, `espera`, `fim`.
- `quem`: `pessoa`, `sistema`, `agente` (IA), `aprovacao` (alguém dá o OK) ou `maquina`.
- `tempo_min` é o trabalho; `espera_min` é quanto fica parado **antes** do passo. Use sempre horas corridas (uma noite parada são 12 h ou mais), para a soma fazer sentido. Sem medição, deixe de fora: o mapa mostra "a medir". Nunca preencha por chute.
- `origem`: `medido` (cronômetro, sistema, apontamento), `informado` (alguém disse) ou `suposto`. Todo tempo precisa de uma.
- `minimo: true` quando a pessoa disse "2 dias ou mais": o mapa mostra "≥".
- Use o tipo `espera` quando a parada tem nome próprio (resposta do fornecedor, secagem, entrega); fila comum antes de um passo vai em `espera_min` do próprio passo. Nunca nos dois.
- Duas fontes que discordam: use a de quem executa e escreva as duas na `nota`.

Há um caso completo em `${CLAUDE_PLUGIN_ROOT}/exemplos/`.

## Procure os desperdícios

Espera, retrabalho, digitar a mesma coisa duas vezes, aprovação que nunca reprova, transporte e movimento à toa, estoque entre etapas, relatório que ninguém lê, informação que mora só na cabeça de uma pessoa.

## Mapa do futuro

Antes de automatizar, tente nesta ordem: **eliminar** o passo, **juntar** com outro, **simplificar**, **padronizar** e só então **automatizar**. Guarde o mapa de hoje: a comparação entre os dois é a melhor página da proposta.
