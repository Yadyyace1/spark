---
name: tarefas
description: A lista de tarefas do Spark, que fica entre uma conversa e outra. Use para anotar algo para depois ("me lembra de...", "anota que..."), ver o que está pendente, marcar como feito, ou quando um pedido grande precisa virar etapas que o Spark vai executando.
---

# Tarefas do Spark

As tarefas ficam no computador da pessoa e aparecem sozinhas no começo de cada conversa. Use o script (sempre com aspas no caminho):

| Para | Comando |
|---|---|
| Ver as abertas | `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" tarefas` |
| Anotar | `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" tarefa nova "Mandar orçamento para a Ana" --para 2026-12-20` |
| Marcar como feita | `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" tarefa feita 3` |
| Apagar | `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" tarefa apagar 3` |
| Limpar as feitas há mais de 7 dias | `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" tarefa limpar` |

`--para` é opcional (data no formato AAAA-MM-DD). Converta "sexta", "amanhã" e "dia 20" para a data certa, olhando a data de hoje que chega no começo da conversa.

## Como usar bem

- **Pedido grande:** quebre em etapas de até uma hora de trabalho, anote cada uma e vá fazendo na ordem. Marque cada etapa como feita assim que terminar, não no fim de tudo.
- **O que depende da pessoa** (uma aprovação, um dado que só ela tem) vira tarefa com o texto começando por "Você:", para ficar claro de quem é a vez.
- **Ao mostrar a lista**, agrupe: atrasadas, hoje, próximos dias, sem data. Termine sugerindo qual o Spark pode fazer agora.
- Nunca anote senhas, chaves ou dados de cartão numa tarefa.
