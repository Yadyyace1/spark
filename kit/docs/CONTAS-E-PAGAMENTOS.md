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

## Entrar com Google, Outlook, Facebook, GitHub e X

O site mostra o botão de cada rede sozinho assim que ela é ligada no Supabase: Authentication > Sign In / Providers (https://supabase.com/dashboard/project/zzfzdrzopmkmuonccqvc/auth/providers). Para cada rede, crie um app no painel de desenvolvedor dela, cole o **Client ID** e o **Client Secret** no Supabase e ative. Em todos os apps, o endereço de retorno (callback / redirect URI) é:

`https://zzfzdrzopmkmuonccqvc.supabase.co/auth/v1/callback`

| Rede | Onde criar o app | No Supabase |
|---|---|---|
| Google | https://console.cloud.google.com/apis/credentials (tela de consentimento + "ID do cliente OAuth", tipo Aplicativo da Web) | Google |
| Outlook / Microsoft | https://entra.microsoft.com > Registros de aplicativo > Novo (contas de qualquer organização **e contas Microsoft pessoais**) e um segredo em "Certificados e segredos" | Azure (URL do tenant: `https://login.microsoftonline.com/common`) |
| Facebook | https://developers.facebook.com/apps > Criar app > "Autenticar e solicitar dados com o Login do Facebook" (permissões `email` e `public_profile`) | Facebook |
| GitHub | https://github.com/settings/developers > New OAuth App (Homepage: o site) | GitHub |
| X | https://developer.x.com/en/portal/dashboard > o app > User authentication settings (OAuth 2.0, Web App, e ligue "Request email from users") | X / Twitter (OAuth 2.0) |

O que o Spark pega de cada rede: o e-mail (para a conta), o nome (vira o nome do perfil se a pessoa ainda não tiver um) e a foto (aparece no topo da conta). Se a pessoa já tem conta com o mesmo e-mail, o Supabase junta as duas.

## E-mails da conta e CRM interno (0.24)

O que muda para quem cria conta:

| E-mail | Quem manda | Quando |
|---|---|---|
| **Confirme seu e-mail** | Supabase Auth, pelo Gmail do Spark | logo depois de criar a conta (o site tem "Não chegou? Reenviar o e-mail") |
| **Crie uma senha nova** | Supabase Auth, pelo Gmail do Spark | quando a pessoa clica em "Esqueci a senha" |
| **Boas-vindas ao Spark** | função `boas-vindas`, pelo mesmo Gmail | uma vez só, quando a pessoa abre a conta já com o e-mail confirmado (até 7 dias depois da confirmação) |

E o **CRM** (`site/crm.html`, link "CRM" no topo da conta, só para a equipe): toda conta nova entra sozinha, com a etapa calculada na hora (**Lead** = contato sem conta, **Cadastrou** = falta confirmar o e-mail, **Confirmou** = plano grátis, **Pro** = plano ativo), plano, origem (e-mail, Google...), último acesso e se o e-mail de boas-vindas já saiu. Dá para anotar, pôr etiquetas e telefone, cadastrar contatos avulsos (leads), buscar, filtrar e exportar uma planilha (CSV para o Excel ou o Google Planilhas).

### Ligar (uma vez)

1. **Banco:** SQL Editor → cole `kit/supabase/migracao-0.24-crm.sql` → **Run**. Depois ponha você na equipe (troque pelo e-mail com que você entra no Spark):
   ```sql
   insert into public.equipe (conta) select id from auth.users where email = 'seu@email.com' on conflict do nothing;
   ```
2. **Senha de app do Gmail:** use um Gmail só do Spark (ou o seu). Ligue a verificação em duas etapas da conta Google e crie uma senha de app em https://myaccount.google.com/apppasswords (nome: "Spark"). O Google mostra 16 letras: é essa a senha do SMTP, não a senha normal do Gmail. O Gmail manda até uns 500 e-mails por dia.
3. **SMTP do Supabase:** Authentication → Emails → **SMTP Settings** (https://supabase.com/dashboard/project/zzfzdrzopmkmuonccqvc/auth/smtp) → ligue **Enable custom SMTP**:
   - Sender email: o Gmail · Sender name: `Spark`
   - Host: `smtp.gmail.com` · Port: `465` · Username: o Gmail · Password: a senha de app
4. **Modelos:** Authentication → Emails → **Templates** (https://supabase.com/dashboard/project/zzfzdrzopmkmuonccqvc/auth/templates):
   - *Confirm signup*: assunto `Confirme seu e-mail no Spark ✦`, corpo = `kit/supabase/emails/confirmar-cadastro.html`
   - *Reset password*: assunto `Crie uma senha nova no Spark`, corpo = `kit/supabase/emails/recuperar-senha.html`
5. **Segredos da função** (Edge Functions → Secrets): `SMTP_USUARIO` = o Gmail e `SMTP_SENHA` = a senha de app. Opcionais: `SMTP_NOME` (padrão "Spark") e `SMTP_HOST` (padrão `smtp.gmail.com`).
6. **Publicar a função:** `npx supabase functions deploy boas-vindas` (ou pelo MCP do Supabase).
7. **Testar:** crie uma conta com um e-mail seu no site → o e-mail de confirmação chega em português → clique → a conta abre e o de boas-vindas chega em seguida → a conta aparece no CRM como "Confirmou", com ✓ em Boas-vindas.

Para trocar o Gmail por um domínio próprio depois (Resend, Brevo etc.), mude só o SMTP do passo 3 e os segredos do passo 5 (`SMTP_HOST` também): o resto continua igual. O Supabase não deixa as funções usarem as portas 25 e 587, por isso a função usa a 465.

### Segurança do CRM

- `public.equipe` não tem política de escrita: ninguém entra na equipe pelo navegador, só pelo SQL Editor.
- `crm_lista()` e a tabela `crm_contatos` só respondem para quem está na equipe (RLS). Os contatos de conta não podem ser apagados pelo CRM (só os avulsos), e o nome e o e-mail deles vêm da própria conta.
- A função `boas-vindas` confere o token da sessão: cada pessoa só dispara o próprio e-mail, uma vez (a marca fica em `crm_contatos.boas_vindas_em`). Se o envio falhar, a marca volta e tenta de novo na próxima visita.
- Um erro no CRM nunca impede alguém de criar a conta: o gatilho só registra um aviso no log do banco.
