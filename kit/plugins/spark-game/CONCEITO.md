# Spark Game: conceito

> Enquanto o Claude trabalha, você mantém a faísca acesa.

## A ideia

Esperar o Claude terminar uma tarefa longa é tempo parado. O **Spark Game** ocupa esse tempo com minijogos de um minuto. Na tela ele se chama **Spark Arcade**.

- Na primeira vez que o Claude começa a trabalhar numa conversa, o painel abre sozinho ao lado do chat.
- `/jogo` abre o painel na janela inteira.
- Os jogos correm só enquanto o Claude está ocupado e param sozinhos quando a resposta chega. Assim você volta para o chat na hora certa.

**Referências:**
- **Activities do Discord:** jogos de navegador rápidos, em que um clique já começa a partida.
- **MMORPG em ASCII do Senje (@ansenjeo):** um mundo inteiro desenhado com caracteres coloridos sobre fundo preto.

## O menu

São quatro cartões, um por jogo, cada um com o recorde. Embaixo ficam os **desafios do dia**, as **faíscas** e a **cor da faísca**. Um clique no cartão (ou as teclas de 1 a 4) começa a partida. Durante o jogo, `< menu` (ou M) volta ao menu.

## Os jogos

### Enxame
- **Você é a nave-faísca**, embaixo da tela. O tiro é automático.
- Os bugs entram em formação (besouros, mariposas e aranhas), mergulham na sua direção e soltam erros.
- A cada 5 ondas chega o **Rei Besouro**, com barra de vida, erros em leque e escolta.
- **Itens:** a lâmpada dá pontos, e a energia aumenta o poder do tiro, até 4 níveis. São 3 vidas.
- **Controles:** mouse, setas ou A e D.

### Faísca
- **Você é a faísca do Spark**, uma estrela de luz com rastro, voando sobre um campo à noite.
- **Pegue as ideias** (orbes dourados). Cada uma pega em sequência aumenta o combo, até x9. Deixar uma passar zera o combo.
- **Desvie dos bugs** (besouros vermelhos). Cada batida custa uma das 3 vidas.
- **A velocidade sobe** a cada 15 segundos.
- **Controles:** mouse, setas ou WASD.

### Caça-bugs
- Os bugs saem de buracos no chão, ficam um instante e fogem. **Clique neles** antes que fujam.
- Cada bug esmagado vale o combo, até x5. Um bug que foge zera o combo.
- **Não clique nas ideias:** cada uma custa 2 segundos.
- A rodada dura 30 segundos, e os bugs ficam cada vez mais rápidos.

### Constelação
- Sete estrelas no céu acendem numa ordem. **Repita a ordem**, clicando nelas ou usando as teclas 1 a 7.
- A cada acerto a sequência cresce uma estrela, e o caminho já acertado vira uma constelação de pontinhos.
- Um erro apaga a constelação. O recorde é a maior sequência repetida.

## Desafios do dia e faíscas

- **Quatro desafios por dia, um de cada jogo,** sorteados pela data. Todo mundo tem os mesmos no mesmo dia. Exemplos:
  - "Faça 25 pontos numa partida da Faísca";
  - "Esmague 18 bugs numa rodada";
  - "Repita uma sequência de 7 estrelas".
- **Prêmio:** cada desafio dá 10, 20 ou 30 **faíscas**, conforme a dificuldade, e cumprir todos dá mais 20.
- **Para que servem as faíscas:** elas **destravam cores da faísca**: Violeta (30), Gelo (80), Esmeralda (150) e Rubi (250). As faíscas não se gastam.
- **Sem dinheiro:** as faíscas são só pontos do jogo. Não tem cripto, nem prêmio em dinheiro, nem loja.

## O jogo reage ao Claude

| O Claude está... | O jogo... |
|---|---|
| trabalhando | corre ("Claude trabalhando", em verde) |
| esperando você (uma permissão, uma pergunta) | pausa: "O Claude precisa de você" |
| pronto | pausa: o jogo corre no próximo pedido |

O jogo também pausa quando a janela do Claude sai de foco e quando o sistema pede menos movimento.

## O visual: Gaussian splats desenhados em ASCII

Nada no jogo é imagem. Tudo o que aparece é um conjunto de **gaussianas 3D**, com posição, forma (covariância), cor e opacidade, montado por código:
- a faísca, as ideias e os bugs;
- as estrelas, a lua e as brasas;
- os tufos de grama.

A cada quadro, a câmera projeta as gaussianas com a mesma conta do Gaussian Splatting (EWA: Σ' = J Σ Jᵀ). Depois elas são rasterizadas de frente para trás, com transmitância, como no 3DGS.

**O "pixel" é uma célula de texto:**
- A luz que chega à célula escolhe um caractere: mais luz, caractere mais cheio, de `.` até `@`.
- A cor da célula vem da mistura das gaussianas.
- Cada material tem sua família de caracteres:
  - a grama usa `, ; | / \`;
  - os bugs usam `x X #`;
  - a lua usa `o O 0 @`;
  - os números usam o próprio algarismo.
- A textura da grama é sorteada pela posição no chão, então anda junto com o mundo.

**Os números fazem parte do desenho.** Uma gaussiana também pode carregar um algarismo, e aí a luz dela acende esse número:
- **Tiros:** são feitos do número do poder da nave. No poder 1 são colunas de 1; no poder 4, de 4.
- **Energia:** o número do próximo poder gira em volta dela.
- **Explosões, chama do motor e rastro da faísca:** são feitos de 0 e 1, que trocam algumas vezes por segundo.
- **Onda:** entre uma onda e outra, o número dela aparece grande, montado com ele mesmo. A nave não atira nessa hora.
- **Dano e pontos:** sobem do lugar do acerto (`-1`, `+20`). A barra do Rei Besouro é feita de 1 (vida) e 0 (dano).
- **Regra:** número nunca machuca. O que machuca é desenhado em `x X #`.

**Como fica na tela:**
- O desenho fica num `Box` `mono`, na grade de caracteres monoespaçados. Por isso é igual no app e no terminal, e o clique cai na célula certa.
- **Paleta da marca Spark:** âmbar `#e0a33b`, dourado `#f6c66a`, brasa `#ff7a1a` e vermelho `#d9534a`, sobre fundo quase preto. A grama é oliva.
- **Leve:** de 200 a 300 splats por quadro (no Enxame, com o Rei Besouro ou muitos bugs, até uns 3.600), a 15 fps, desenhados pelo processador, com uns 4 ms por quadro na janela inteira. A placa de vídeo fica livre.
- **Tamanho:** se o texto passa do limite do app, os tons de cor diminuem até caber.

## O que fica guardado

Fica tudo no próprio computador (`$.store` do Claude Code), e nada sai da máquina:
- o recorde de cada jogo e as partidas;
- as faíscas;
- a cor escolhida;
- os desafios do dia.

O recorde da primeira versão do jogo (só a Faísca) é aproveitado.

## Fora desta versão (ideias para depois)

- **Mais jogos no menu:** por exemplo, um modo Zen sem bugs, ou um jogo de digitação.
- **Brilho de verdade:** uma camada `blur` do desktop atrás dos caracteres mais claros, como bloom.
- **Resumo da espera:** "você jogou 3 min enquanto o Claude trabalhava 4 min".
- **Fundo na GPU:** um cenário de splats atrás da conversa (`Shader`), que pulsa quando o Claude trabalha.
- **Ranking e prêmios:** só se for decidido. A versão do kit não tem cripto nem prêmio em dinheiro.
