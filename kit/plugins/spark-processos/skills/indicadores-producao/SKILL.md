---
name: indicadores-producao
description: Calcula e explica indicadores de produção - OEE (disponibilidade, desempenho, qualidade), takt time, gargalo, capacidade, balanceamento de linha e tempo de travessia - com a conta à mostra. Use para "OEE", "gargalo", "takt", "capacidade da linha", "quantas peças consigo fazer", "eficiência da máquina" ou "balancear a linha".
---

# Indicadores de produção

Exemplo: `/indicadores-producao turno de 8 h, 30 min de pausa, 47 min parado, ciclo de 1 s, 19.271 peças, 423 com defeito`

## Como fazer

1. **Junte os dados e a origem de cada um** (medido, sistema, informado). Falta algum? Peça, ou mostre o resultado como faixa.
2. **Calcule com o script, nunca de cabeça.** Salve os dados num arquivo e rode `node "${CLAUDE_PLUGIN_ROOT}/scripts/indicadores.mjs" <conta> <dados.json>`.
3. **Desconfie:** desempenho acima de 100% ou OEE acima de 90% quase sempre é ciclo ideal errado ou parada não anotada.
4. **Traduza em dinheiro ou em peças.** "OEE de 62%" não move ninguém; "2 h por turno perdidas em setup" move.
5. **Aponte uma ação**, a da maior perda ou do gargalo.

## Contas

**`oee`** — uma máquina. Um período:
`{ "turno_min": 480, "paradas_planejadas_min": 60, "paradas_min": 47, "ciclo_ideal_s": 1, "produzidas": 19271, "refugo": 423 }`

- Disponibilidade = tempo rodando ÷ tempo planejado
- Desempenho = produzidas × ciclo ideal ÷ tempo rodando
- Qualidade = peças boas ÷ produzidas
- OEE = os três multiplicados

Vários turnos ou dias: o que é igual em todos fica fora da lista, e `grupo` compara turnos ou produtos.
`{ "turno_min": 480, "paradas_planejadas_min": 60, "ciclo_ideal_s": 30, "periodos": [{ "nome": "01/12 A", "grupo": "A", "paradas_min": 45, "produzidas": 610, "refugo": 18 }] }`

O script soma os tempos (média de OEE dá número errado), mostra o pior período e cada grupo, e deixa em `fora` o que tem buraco ou desempenho acima de 100%.

Ao passar a planilha para esse formato:
- **Campo em branco não é zero.** Deixe o campo de fora; o período sai da conta e vira pergunta para o cliente.
- **Texto como "1h20"** vira minutos (80), e você avisa que converteu.
- **Refeição e pausa** são paradas planejadas. Confirme que não estão somadas também nas paradas.

**`linha`** — takt, gargalo, capacidade e balanceamento:
`{ "tempo_disponivel_min": 440, "demanda": 400, "pecas_em_processo": 900, "postos": [{ "nome": "Corte", "ciclo_s": 45, "recursos": 1, "eficiencia_pct": 85 }] }`

- Takt = tempo disponível ÷ demanda: o ritmo que o cliente pede.
- Gargalo = o posto com o maior ciclo efetivo. A linha não anda mais rápido que ele.
- `recursos` são máquinas ou pessoas iguais em paralelo; `eficiencia_pct` é o OEE do posto, se já foi medido.
- Tempo de travessia = peças em processo ÷ peças que saem por período (lei de Little). Vale para uma linha estável.

## Como ler

- **O gargalo manda.** Automatizar um posto que não é gargalo só aumenta a fila na frente dele. Antes de comprar máquina: o gargalo para no almoço? Faz peça que já vem com defeito? Perde tempo em setup?
- **Não compare OEE entre empresas** sem conferir a definição: umas tiram as paradas planejadas, outras não. Compare a máquina com ela mesma.
- **Perdas quase empatadas:** diga que a ordem pode mudar e o que medir para decidir.
- **Maior perda é a de ritmo?** Ela é uma sobra da conta, sem causa anotada. A primeira ação é cronometrar o ciclo real e anotar as paradas curtas.
- **Média esconde.** Olhe também o pior dia e a diferença entre turnos.
- Um turno só não prova nada: use de duas a quatro semanas, ou diga que é uma amostra.

## Entrega

Tabela com o resultado e a origem dos dados, a conta em uma linha, o que ela quer dizer, **uma** ação e o que medir depois. Se houver muitos dados, gere uma planilha com as fórmulas.
