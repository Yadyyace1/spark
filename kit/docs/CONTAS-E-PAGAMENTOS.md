# Contas e pagamentos do Spark

O login e os planos rodam em serviços prontos, sem servidor para manter:

| Peça | Serviço | Custo |
|---|---|---|
| Contas (e-mail e senha, Google, recuperar senha, confirmação por e-mail) | **Supabase Auth** | grátis até 50 mil usuários ativos por mês |
| Banco (perfis, planos, comunidade) | **Supabase** (Postgres com RLS) | grátis (500 MB) |
| Cobrança no Brasil (Pix, boleto, cartão em até 12x) | **Mercado Pago**, chamado pelas funções do Supabase | só a taxa por venda |
| Cobrança internacional (cartão de qualquer país, assinatura anual, portal do cliente) | **Stripe**, chamado pelas funções do Supabase | só a taxa por venda |
| Página de conta e planos | **site/** publicado na Vercel | grátis |

O assistente do instalador também tem login (mesma conta). A compra e o cartão ficam na página **conta.html** do site. A pessoa escolhe **Brasil** (Mercado Pago) ou **Internacional** (Stripe), e a página abre o pagamento seguro do serviço escolhido: **os dados do cartão nunca passam pelo Spark**.

## Planos

| Plano | Preço | Mercado Pago (Brasil) | Stripe (internacional) |
|---|---|---|---|
| Anual | R$ 99,90 por ano | pagamento único por ano (Pix, boleto ou cartão parcelado); renovar antes de vencer soma mais um ano | assinatura que renova sozinha; cancelar no portal |
| Vitalício | R$ 499 uma vez | Pix, boleto ou cartão em até 12x | pagamento único no cartão |

Os preços ficam em `supabase/functions/_shared/comum.ts` (`PLANOS`, em centavos) e no texto de `site/index.html` e `site/conta.html`.

### Parcelamento e PayPal

- O parcelamento (até 12x, segredo `MP_PARCELAS` para mudar) é do **Mercado Pago**. O Stripe no Brasil não parcela.
- **PayPal** não está incluído: seria uma conta e uma integração à parte (PayPal Checkout).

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

### 2b. Mercado Pago

1. Entre em **mercadopago.com.br/developers** com a conta do Mercado Pago que vai receber e crie uma aplicação (**Suas integrações → Criar aplicação**, produto *Checkout Pro*).
2. **Credenciais de produção** (ou de teste, para começar): copie o **Access Token**.
3. **Webhooks → Configurar notificações**: URL `https://<ref-do-projeto>.supabase.co/functions/v1/mercadopago-webhook`, evento **Pagamentos**. Salve e copie a **assinatura secreta**.

### 3. Funções do Supabase (com o Supabase CLI ou pelo MCP do Supabase)

```powershell
cd kit
npx supabase login
npx supabase link --project-ref <ref-do-projeto>
npx supabase functions deploy pagamento
npx supabase functions deploy stripe-webhook
npx supabase functions deploy mercadopago-webhook
```

Segredos das funções (**Edge Functions → Secrets** no painel, ou `npx supabase secrets set NOME=valor`):

| Segredo | Valor |
|---|---|
| `STRIPE_SECRET_KEY` | a Secret key do Stripe |
| `STRIPE_WEBHOOK_SECRET` | o `whsec_...` do passo 4 |
| `MP_ACCESS_TOKEN` | o Access Token do Mercado Pago |
| `MP_WEBHOOK_SECRET` | a assinatura secreta do webhook do Mercado Pago |
| `MP_PARCELAS` | opcional: até quantas parcelas (padrão 12) |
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
2. comprar o anual pelos dois meios → a página volta com "Pagamento recebido" e o plano aparece em segundos (no Mercado Pago, use os cartões e usuários de teste da conta de desenvolvedor);
3. "Gerenciar pagamento" → portal do Stripe → cancelar → o plano some no fim do período;
4. a comunidade só aparece com plano ativo.

Depois, troque a `STRIPE_SECRET_KEY` e o webhook para os de produção (`sk_live_...`).

## Segurança

- Toda tabela tem **RLS**: cada pessoa lê só o próprio perfil e a própria assinatura; a comunidade só abre com plano ativo.
- O plano **só muda pelos webhooks**: o do Stripe confere a assinatura do aviso; o do Mercado Pago confere a assinatura e ainda busca o pagamento na API para checar situação, valor e moeda. Ninguém consegue se dar um plano pelo navegador.
- As chaves secretas (Supabase, Stripe e Mercado Pago) ficam só nos segredos das funções, nunca no site nem no repositório.
