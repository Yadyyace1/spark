# Padrões para equipes de agentes

Do mais simples para o mais caro. Fontes: Anthropic, [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents) e [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), e a [documentação de subagentes](https://code.claude.com/docs/en/sub-agents) do Claude Code, lidas em 27/12/2026. A Anthropic avisa que parte das ferramentas citadas no primeiro texto mudou desde 2024.

| Padrão | Como funciona | Exemplo na indústria | Evite quando |
|---|---|---|---|
| **Corrente** | um passo entrega para o próximo, com conferência no meio | ler pedido → checar campos → preparar lançamento | os passos mudam a cada caso |
| **Triagem** | classifica e manda para o especialista | chamado de manutenção: elétrica, mecânica ou operação | as categorias se misturam |
| **Paralelo** | partes independentes ao mesmo tempo | comparar 5 fornecedores com os mesmos critérios | uma parte depende da outra |
| **Coordenador e ajudantes** | um agente divide o trabalho na hora e junta tudo | investigar a causa de atraso em vários setores | dá para saber os passos antes |
| **Quem faz e quem confere** | um produz, outro critica com critério claro | instrução de trabalho e revisão de segurança | não existe critério de "certo" |

## O pedido para um subagente

Ele não viu a conversa. O pedido precisa ter:

1. **Objetivo:** o que resolver e para quê.
2. **Material:** arquivos exatos e o que já foi descartado.
3. **Limites:** o que não é para fazer e onde parar.
4. **Formato da resposta:** tabela, lista, tamanho máximo.

Pedido vago faz dois ajudantes repetirem o mesmo trabalho e deixarem um buraco no meio.

## Tamanho da equipe

- Achar um dado: 1 agente.
- Comparar poucas opções: 2 a 4.
- Mais do que isso, só com trabalho de fato separado e valor que pague.

Subagentes podem chamar outros (até três camadas, por padrão, no Claude Code), mas uma camada resolve quase tudo e é bem mais fácil de entender quando dá errado.

## Ferramentas do agente

- Poucas e completas. "Consultar pedido" é melhor que cinco ferramentas pequenas que ele precisa combinar.
- Nome que se explica e resposta curta, com nomes em vez de códigos.
- Erro que ensina: "Informe a data como AAAA-MM-DD", e não "Erro 400".
- Separe leitura de escrita. A de escrita pede aprovação.

## Quando dá errado

- **Limite de tentativas:** `maxTurns` no cabeçalho, ou "depois de 3 tentativas, pare e avise".
- **Retomar de onde parou:** grave o progresso em arquivo; não recomece do zero.
- **Registro:** o que recebeu, o que decidiu, o que usou.
- **Não repetir efeito:** antes de criar algo, confira se já existe.

## Equipe de exemplo: do pedido ao prazo

| Agente | Faz | Ferramentas | Precisa do OK |
|---|---|---|---|
| Coordenador (a conversa) | recebe o pedido, chama os outros, monta a resposta | as da conversa | enviar ao cliente |
| Leitor de pedidos | extrai itens, quantidades e datas | leitura | – |
| Conferente de estoque | compara com o estoque | leitura | – |
| Programador | sugere a data pela capacidade do gargalo | leitura e cálculo | mudar a programação |
| Revisor | procura erro e promessa sem base | leitura | – |

Comece com aprovação humana em tudo. É o histórico de acertos que libera etapas, uma por vez.
