# spark-game

**Spark Game** (na tela, **Spark Arcade**): quatro minijogos curtos num painel, que rodam **enquanto o Claude trabalha** e pausam quando ele termina ou precisa de você.

```
/plugin install spark-game --marketplace Yadyyace1/spark
```

- **Menu de jogos rápidos:** como as Activities do Discord, um clique (ou as teclas de 1 a 4) já começa a partida.
  - **Enxame:** a sua nave-faísca atira sozinha nos bugs que descem em formação. Você move com o mouse ou as setas, pega a energia para o tiro ficar mais forte e enfrenta o Rei Besouro a cada 5 ondas. São 3 vidas.
  - **Faísca:** você é a faísca do Spark. Pegue as **ideias** (combo até x9) e desvie dos **bugs**. São 3 vidas, e a velocidade sobe a cada 15 segundos. Controles: mouse, setas ou WASD.
  - **Caça-bugs:** clique nos bugs que saem do chão antes que eles fujam. Não clique nas ideias, porque cada uma custa 2 segundos. A rodada dura 30 segundos.
  - **Constelação:** as estrelas acendem numa ordem, e você repete clicando nelas ou usando as teclas 1 a 7. A cada acerto, a sequência cresce uma estrela.
- **Desafios do dia:** são quatro por dia, um de cada jogo.
  - Cada um dá de 10 a 30 **faíscas**, e cumprir todos dá mais 20.
  - As faíscas destravam cores novas para a sua faísca. São só pontos do jogo, sem cripto e sem prêmio.
- **Reage ao Claude:**
  - corre enquanto ele trabalha;
  - pausa quando ele espera uma resposta sua;
  - pausa quando a resposta chega;
  - pausa quando a janela sai de foco.
- **Visual:** são Gaussian splats feitos por código e desenhados em **ASCII colorido**, numa noite com lua, estrelas, brasas e grama que se mexe. Quem desenha é o processador, então a placa de vídeo fica livre.
- **Números na tela:** o tiro da nave é feito do número do poder dela, o dano e os pontos sobem na tela, e as explosões voam em 0 e 1.
- **Recordes, faíscas, cor escolhida e desafios** ficam guardados só no seu computador.

Comandos:
- `/jogo` abre o Spark Arcade na janela inteira do app. O Esc volta ao chat, e o painel continua ao lado.
- **No jogo:** M ou `< menu` volta ao menu, e C troca a cor da faísca.
- **Abertura automática:** por padrão, o painel abre sozinho, ao lado do chat, na primeira vez que o Claude trabalha numa conversa. Dá para desligar em `/config`.

O conceito do jogo está em [CONCEITO.md](CONCEITO.md).
