# spark-processos

**Spark Processos**: consultoria de processos, engenharia de produção e automação industrial, em português.

```
/plugin install spark-processos --marketplace Yadyyace1/spark
```

Comece por `/consultoria`: ela conduz o caso e chama o resto.

| Skill | Quando usar |
|---|---|
| `consultoria` | caso novo: perguntas da primeira conversa, visita, relatório e proposta |
| `mapear-processo` | desenhar como o processo é hoje e como vai ficar |
| `indicadores-producao` | OEE, takt, gargalo, capacidade e balanceamento |
| `priorizar-automacao` | o que automatizar primeiro, com qual solução e em quanto tempo se paga |
| `projeto-automacao` | fluxo futuro, ferramenta, exceções, aprovações, piloto e segurança |
| `criar-agentes` | decidir se precisa de agente, montar a equipe, escrever e testar |

| Especialista | O que faz |
|---|---|
| `analista-processos` | lê muito material do cliente e devolve o processo mapeado e as perguntas que faltam |
| `engenheiro-producao` | analisa apontamentos e planilhas e acha a maior perda |
| `arquiteto-automacao` | desenha a solução mais simples que o cliente consegue manter |
| `revisor-automacao` | procura erro e risco antes da entrega; só lê |

## O que ele gera

- **Mapa do processo:** uma página que abre em qualquer navegador e um arquivo `.bpmn`, no padrão que Bizagi, Camunda e bpmn.io usam.
- **Contas à mostra:** todo número sai de um programa testado e diz de onde veio.
- **Arquivos de agente** prontos para o projeto do cliente, já conferidos.

Há um caso fictício em `exemplos/`.

## Limites

- A IA lê e recomenda; não comanda máquina. Mudança em comando elétrico, CLP ou sistema de segurança é de profissional legalmente habilitado.
- Os dados do cliente ficam na pasta do caso, no computador de quem usa. O que entra na conversa é lido pelo Claude, como em qualquer conversa.
- As referências de NR-12, n8n e agentes têm a data da consulta: confira antes de usar numa proposta.

## Testes

`node --test kit/plugins/spark-processos/tests/`
