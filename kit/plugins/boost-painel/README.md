# boost-painel

O painel **Hoje** do Spark, em dois lugares:

- **na página de criar**: numa conversa nova, aparece logo acima da caixa de mensagem, com o pedido, os atalhos, as suas skills e o uso do limite; some quando a conversa começa (ou no botão Esconder por agora);
- **ao lado do chat** (`/painel`): métricas, projetos, caixa de arquivos, personalização e lembretes.

```
/plugin install boost-painel --marketplace Yadyyace1/spark
```

- **Com o Spark Agente instalado**: dois cartões mostram as tarefas do Spark (um clique conclui ou pede para ele começar) e o que ele já sabe do seu negócio.
- **"O que vamos criar hoje?"**: um campo para escrever o pedido. Enter envia para o Claude.
- **Atalhos**: pedidos de um clique, escolhidos em `/config` (separados por `|`) ou no onboarding.
- **Métricas**: conversas do dia, projetos, lembretes e barras do contexto e dos limites de 5 horas (com o horário em que zera) e da semana.
- **Projetos recentes**: as pastas em que você mais trabalhou com o Claude, com link para abrir.
- **Caixa de arquivos**: jogue arquivos em `~/Spark/Caixa de entrada` e clique em **Analisar os arquivos**. A lista se atualiza sozinha a cada resposta.
- **Personalizar o Claude**:
  - **tema**: troca com um clique (precisa do `boost-temas`);
  - **modelo e conversa**: trocar o modelo, compactar, nova conversa, configurações e conectores (o botão já escreve o comando na caixa de mensagem);
  - **segurança**: fazer backup e restaurar (precisa do `boost-backup`).
- **Lembretes**: `/lembrete seu texto`; um clique marca como feito e outro apaga.
- **A engrenagem (⚙)**, nos dois lugares, ou `/painel ajustes`:
  - **Parte de cima do chat**: Mostrar ou Tirar, de vez;
  - **Barra da direita**: Abrir sozinha ou Só quando eu pedir (`/painel`);
  - **o que aparece**: cada parte some ou volta com um clique;
  - **edição**: o seu nome, os atalhos (até 6) e as skills (até 12).
- **Dica do dia** para gastar menos do seu limite.

Comandos: `/painel` abre o painel, `/painel ajustes` abre a engrenagem e `/lembrete <texto>` anota um lembrete. As mesmas opções ficam em `/config`.
