# Agente na nuvem e conector do Claude: como ligar

O código está pronto e testado num banco local. Nada disto funciona em produção até estes passos serem feitos, nesta ordem.

| Parte | Para quem | O que faz |
|---|---|---|
| Página `site/agente.html` | toda conta | memória do negócio, tarefas, clientes, rotinas e entregas |
| Função `conector` | toda conta | leva memória, tarefas e clientes para o Claude (celular, web e computador). Sem custo de IA para o Spark |
| Função `agente-nuvem` | só plano ativo | roda as rotinas com o computador desligado e entrega na página e por e-mail. **Gasta créditos da Claude Console** |

## 1. Banco e página
1. SQL Editor: rode `migracao-0.25-agente.sql` (pode rodar de novo sem problema).
2. Publique as funções: `supabase functions deploy pagamento conector`. A `pagamento` mudou: ela passou a recusar o token de aplicativos conectados. **Publique antes de ligar o OAuth do passo 2.**
3. Publique o site.

Antes de abrir para clientes: a conta precisa voltar a ser oferecida (SMTP próprio e confirmação de e-mail ligada), e `site/privacidade.html` precisa dizer que o Spark guarda a memória do negócio e os clientes que a pessoa cadastrar, e que as rodadas da nuvem usam a Anthropic.

## 2. Conector
1. Authentication > OAuth Server: ligue, com o caminho de autorização `/conectar.html` e o registro dinâmico de aplicativos permitido.
2. Authentication > URL Configuration: o Site URL tem de ser o endereço do site, porque o caminho acima parte dele.
3. Teste com a sua conta: no Claude, adicione um conector personalizado com o endereço que aparece em `agente.html`.

Quem protege: `conectar.html` só libera o acesso se o código voltar para claude.ai, claude.com ou para este computador, e o token do Claude não lê nenhuma tabela direto (só as funções do conector).

Com domínio próprio para o conector, crie o segredo `CONECTOR_URL` com o endereço completo e ponha o mesmo em `conector:` no `config.js`.

## 3. Agente na nuvem
1. Claude Console: crie um workspace só para o Spark, com limite de gasto mensal, e uma chave nele.
2. Edge Functions > Secrets: `ANTHROPIC_API_KEY` (a chave) e `AGENTE_RELOGIO` (uma senha comprida inventada).
3. `supabase functions deploy agente-nuvem`.
4. SQL Editor: rode `relogio-agente.sql`, trocando o endereço e a senha.

O agente e o ambiente são criados sozinhos na primeira rodada. Para mudar o texto ou as ferramentas, edite `functions/agente-nuvem/index.ts` e publique: ele percebe a mudança e atualiza.

### Custo e limites
A tabela `agente_limites` guarda o teto por conta, em centavos de dólar: hoje 100 por mês no mensal, 60 no anual e no vitalício, e 25 por rodada. Quando acaba, as rotinas param até o dia 1º. Veja o gasto real antes de mexer:

```sql
select date_trunc('month', comecou_em) as mes, count(*) as rodadas, round(avg(custo), 1) as media, sum(custo) as total
from agente_execucoes where status <> 'sem_limite' group by 1 order by 1 desc;
```

Um teto por rodada pode passar um pouco: a Anthropic confere o gasto entre um passo e outro.

### Desligar
`select cron.unschedule('spark-agente');` para o relógio. As rotinas ficam guardadas.
