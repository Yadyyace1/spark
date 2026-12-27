---
name: projeto-automacao
description: Transforma uma oportunidade aprovada em projeto de automação - fluxo futuro, ferramentas, regras, exceções, aprovações, segurança, piloto, treinamento e indicadores. Use para "projeto de automação", "montar o workflow", "fluxo no n8n", "Make", "Power Automate", "plano de implantação" ou "integrar os sistemas".
---

# Projeto de automação

Exemplo: `/projeto-automacao pedido que chega por e-mail entra sozinho no sistema`

Antes de começar, tenha o mapa de hoje e a conta de retorno. Se não existirem, faça uma versão rápida com `mapear-processo` e `priorizar-automacao`.

## 1. Defina em uma página

- **Gatilho:** o que faz começar (e-mail, horário, formulário, leitura de sensor).
- **Dados:** de onde vêm, para onde vão e qual sistema manda quando dois discordam.
- **Regras:** se isto, então aquilo. Teste cada uma com um caso real.
- **Exceções:** dado faltando, sistema fora do ar, pedido repetido, valor fora do normal. Cada uma tem um destino e um responsável.
- **Aprovação:** onde uma pessoa precisa dar o OK. Dinheiro, mensagem para cliente, documento fiscal, exclusão e qualquer coisa que mova máquina **sempre** têm.
- **Registro:** o que ficou gravado de cada execução, para achar o erro depois.
- **Plano B:** como o time trabalha se a automação cair.

Desenhe o mapa `futuro` com `mapear-processo`, marcando `sistema`, `agente` e `aprovacao`.

## 2. Escolha a ferramenta

Leia `${CLAUDE_PLUGIN_ROOT}/skills/projeto-automacao/references/ferramentas.md`. Prefira o que o cliente já paga e já sabe usar. Contas, licenças e chaves ficam **no nome do cliente**, nunca do consultor. Preço e limites mudam: confira no site oficial no dia da proposta.

## 3. Segurança

Leia `${CLAUDE_PLUGIN_ROOT}/skills/projeto-automacao/references/seguranca.md` se houver máquina, chão de fábrica, dados pessoais ou IA no meio. Duas linhas que não se cruzam:

- **IA lê e recomenda; não comanda máquina** nem altera CLP, receita, alarme ou intertravamento.
- **Função de segurança não passa pela automação de escritório.** Parada de emergência, proteção e intertravamento são projeto de profissional habilitado.

## 4. Fases

1. **Sombra (1 a 2 semanas):** a automação roda ao lado do processo manual, sem efeito. Compare os resultados.
2. **Piloto (2 a 4 semanas):** um setor, um produto ou um turno, com aprovação humana em tudo.
3. **Ampliar:** tire aprovações só onde o piloto mostrou que não fazem falta.
4. **Rotina:** dono definido, alerta de falha, revisão mensal.

Escreva antes o **critério de passar de fase** em número ("30 dias, 95% dos pedidos certos, nenhum erro fiscal") e o de **parar**.

## 5. Execução

- Monte primeiro em ambiente de teste, com dados fictícios.
- Teste o caminho normal, cada exceção, o pedido repetido e a queda de energia ou de internet no meio.
- Rodar duas vezes não pode duplicar pedido, nota nem pagamento.
- Ligar em produção, criar conta ou contratar serviço pede o OK da pessoa.

## Entrega

Documento do projeto (página única + mapa futuro + tabela de exceções + fases com critérios + custos com origem), checklist de testes com o resultado de cada um, guia de uma página para quem usa e a lista do que depende do cliente. Passe pelo `revisor-automacao` antes de entregar.
