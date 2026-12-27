---
name: priorizar-automacao
description: Decide o que automatizar primeiro - lista as oportunidades, escolhe o tipo certo de solução (regra, integração, robô de tela, IA, agente ou máquina), calcula horas liberadas, economia e retorno, e monta a fila. Use para "o que vale automatizar", "retorno da automação", "ROI", "payback", "prioridades" ou "dá para automatizar isso?".
---

# Priorizar automação

Exemplo: `/priorizar-automacao lançar nota, conferir estoque e responder orçamento, 3 pessoas, R$ 28/h`

## 1. Vale automatizar?

Bom candidato: acontece muito, segue regra clara, os dados já estão digitais e o erro custa caro.
Mau candidato: acontece pouco, muda toda semana, depende de julgamento que ninguém explica, ou vai deixar de existir. Um processo quebrado se conserta antes.

## 2. Escolha a solução mais simples que resolve

Suba um degrau só quando o de baixo não der conta:

1. **Eliminar ou padronizar** — um formulário certo resolve muita coisa.
2. **Regra ou fórmula** — planilha, configuração do sistema que o cliente já paga.
3. **Integração** — um sistema avisa o outro (n8n, Make, Zapier, Power Automate).
4. **Robô de tela (RPA)** — só quando o sistema não tem outra porta. Quebra quando a tela muda.
5. **IA num passo** — ler documento, classificar, resumir ou redigir, com conferência.
6. **Agente** — quando o caminho muda a cada caso e não dá para escrever as regras. Veja `criar-agentes`.
7. **Máquina, sensor ou CLP** — processo físico. É projeto de engenharia.

## 3. Calcule

Monte a lista e rode `node "${CLAUDE_PLUGIN_ROOT}/scripts/indicadores.mjs" priorizar <dados.json>`:

`{ "oportunidades": [{ "nome": "Lançar nota de entrada", "vezes_mes": 600, "minutos_por_vez": 6, "custo_hora": 28, "parte_automatizavel_pct": 70, "erros_mes": 12, "custo_por_erro": 80, "erros_evitados_pct": 60, "esforco": 2, "risco": 2, "custo_implantacao": 4000, "custo_mensal": 150 }] }`

- `custo_hora`: salário com encargos ÷ horas trabalhadas, informado pelo cliente.
- `esforco` e `risco`: de 1 (baixo) a 5 (alto). Risco 4 ou 5: segurança de pessoas, dinheiro saindo, obrigação fiscal, dado sensível.
- `custo_mensal` inclui licença, uso de IA e **manutenção**. Automação sem dono quebra em silêncio.

A nota soma ganho (50), facilidade (30) e segurança (20). Ela organiza a conversa; quem decide é o cliente.

## 4. Entregue

Tabela em ordem com: oportunidade, solução, horas por mês, ganho previsto e conservador, retorno em meses, decisão. Depois, o **primeiro piloto** sugerido (algo pequeno, visível e de baixo risco) e o que falta medir.

## Cuidados

- Mostre sempre o cenário conservador (metade do ganho). Se só fecha no otimista, diga.
- Hora liberada não é dinheiro no caixa: combine com o cliente o que a pessoa vai fazer com ela.
- Não venda como corte de gente. Se o cliente quiser esse caminho, a decisão e a conversa são dele, com apoio jurídico.
- Faltou dado? Escreva "a medir" em vez de preencher com um número bonito.
