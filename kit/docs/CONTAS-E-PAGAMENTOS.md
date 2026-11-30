# Contas e pagamentos do Spark

O login e os planos rodam em serviços prontos, sem servidor para manter:

| Peça | Serviço | Custo |
|---|---|---|
| Contas (e-mail e senha, Google, recuperar senha, confirmação por e-mail) | **Supabase Auth** | grátis até 50 mil usuários ativos por mês |
| Banco (perfis, planos, comunidade) | **Supabase** (Postgres com RLS) | grátis (500 MB) |
| Cobrança (cartão, assinatura anual, portal do cliente) | **Stripe**, chamado pelas funções do Supabase | só a taxa por venda |
| Página de conta e planos | **site/** publicado na Vercel | grátis |

O assistente do instalador também tem login (mesma conta). A compra e o cartão ficam na página **conta.html** do site, que abre as páginas seguras do Stripe: **os dados do cartão nunca passam pelo Spark**.

## Planos

| Plano | Preço | Como cobra |
|---|---|---|
| Anual | R$ 99,90 por ano | assinatura que renova sozinha; dá para cancelar no portal |
| Vitalício | R$ 499 uma vez | pagamento único |

Os preços ficam em `supabase/functions/_shared/comum.ts` (`PLANOS`, em centavos) e no texto de `site/index.html` e `site/conta.html`.

### Parcelamento e PayPal

- **O Stripe no Brasil não oferece parcelamento** no cartão nem PayPal. Com ele, o vitalício é cobrado à vista no cartão (Pix e boleto podem ser ligados no painel do Stripe, em Payment methods).
- Para **parcelar em até 12x** com Visa, Mastercard, Elo, Hipercard e Amex, mais Pix e boleto, o serviço brasileiro indicado é o **Mercado Pago** (ou Pagar.me). Dá para trocar só a função `pagamento` mantendo o resto.
- **PayPal** é uma conta e uma integração à parte (PayPal Checkout).

## Ligar tudo (uma vez)

### 1. Supabase

1. Crie a conta em **supabase.com** e um projeto novo (região **South America (São Paulo)**). Guarde a senha do banco num gerenciador de senhas.
2. **SQL Editor → New query**: cole o conteúdo de `kit/supabase/esquema.sql` e clique em **Run**.
3. **Authentication → URL Configuration**:
   - *Site URL*: o endereço do site, por exemplo `https://spark.vercel.app/conta.html`;
   - *Redirect URLs*: o mesmo endereço e `http://127.0.0.1:*/**` (o assistente local).
4. **Authentication → Providers**: o e-mail já vem ligado. Para o Google, siga o guia do próprio Supabase (precisa de um "OAuth client" no Google Cloud) e depois ponha `google: true` em `site/config.js`.
5. **Settings → API Keys**: copie a **URL do projeto** e a **chave publicável** (`sb_publishable_...`). Nunca use a chave secreta fora das funções.

### 2. Stripe

1. Crie a conta em **stripe.com** (Brasil) e complete a ativação (dados da empresa ou pessoa física, conta bancária). Comece no **modo de teste**.
2. **Developers → API keys**: copie a **Secret key** (`sk_test_...` no teste, `sk_live_...` depois).
3. **Settings → Billing → Customer portal**: ative o portal (trocar cartão, faturas, cancelar assinatura) e salve.

### 3. Funções do Supabase (com o Supabase CLI ou pelo MCP do Supabase)

```powershell
cd kit
npx supabase login
npx supabase link --project-ref <ref-do-projeto>
npx supabase functions deploy pagamento
npx supabase functions deploy stripe-webhook
```

Segredos das funções (**Edge Functions → Secrets** no painel, ou `npx supabase secrets set NOME=valor`):

| Segredo | Valor |
|---|---|
| `STRIPE_SECRET_KEY` | a Secret key do Stripe |
| `STRIPE_WEBHOOK_SECRET` | o `whsec_...` do passo 4 |
| `SITE_URL` | o endereço do site, sem barra no fim (ex.: `https://spark.vercel.app`) |
| `ORIGENS_PERMITIDAS` | opcional: outros endereços do site, separados por vírgula |

### 4. Webhook do Stripe

**Developers → Webhooks → Add endpoint**:
- URL: `https://<ref-do-projeto>.supabase.co/functions/v1/stripe-webhook`
- Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.deleted`, `charge.refunded`
- Copie o **Signing secret** (`whsec_...`) para o segredo `STRIPE_WEBHOOK_SECRET`.

### 5. Site e assistente

- `kit/site/config.js`: `url` e `chave` do passo 1.5. Publique a pasta `kit/site` na Vercel.
- `kit/plugins/boost-onboarding/dados/marca.json`: acrescente
  ```json
  "supabase": { "url": "https://<ref>.supabase.co", "chave": "sb_publishable_..." },
  "site": "https://spark.vercel.app"
  ```
  e monte o instalador de novo. A partir daí o assistente pede login antes das configurações.

### 6. Testar antes de vender

No modo de teste do Stripe, use o cartão `4242 4242 4242 4242` (qualquer data futura e CVC). Confira:
1. criar conta → e-mail de confirmação → entrar;
2. comprar o anual → a página volta com "Pagamento recebido" e o plano aparece em segundos;
3. "Gerenciar pagamento" → portal do Stripe → cancelar → o plano some no fim do período;
4. a comunidade só aparece com plano ativo.

Depois, troque a `STRIPE_SECRET_KEY` e o webhook para os de produção (`sk_live_...`).

## Segurança

- Toda tabela tem **RLS**: cada pessoa lê só o próprio perfil e a própria assinatura; a comunidade só abre com plano ativo.
- O plano **só muda pelo webhook** (assinado pelo Stripe e conferido na função); ninguém consegue se dar um plano pelo navegador.
- A chave secreta do Supabase e a do Stripe ficam só nos segredos das funções, nunca no site nem no repositório.
