// Função "pagamento": abre a página de pagamento de um plano e o portal do cliente. Quem chama precisa estar logado
// (o token da sessão vai no Authorization). Dois meios:
//   - Mercado Pago (Brasil): Pix, boleto e cartão em até 12x. O anual é um pagamento por ano, sem renovação automática.
//   - Stripe (internacional): cartão de qualquer país. O anual é uma assinatura que renova sozinha.
// Os dados do cartão nunca passam pelo Spark: a pessoa digita direto nas páginas do Mercado Pago ou do Stripe.
import { admin, deAplicativo, mercadoPago, PARCELAS, PLANOS, type Plano, SITE, stripe, responder, cors } from "../_shared/comum.ts"

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== "POST") return responder(req, 405, { erro: "use POST" })
  if (!SITE) return responder(req, 503, { erro: "a venda ainda não foi ligada (falta SITE_URL)" })

  // Quem é: confere o token da sessão no Supabase Auth.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
  const db = admin()
  const { data: quem, error: erroUsuario } = await db.auth.getUser(token)
  if (erroUsuario || !quem.user) return responder(req, 401, { erro: "entre de novo" })
  // O Claude conectado (função "conector") não mexe em pagamento: só a pessoa, na página da conta.
  if (deAplicativo(token)) return responder(req, 403, { erro: "abra a página da sua conta para isso" })
  const usuario = quem.user

  let pedido: { acao?: string; plano?: string; provedor?: string }
  try { pedido = await req.json() } catch { return responder(req, 400, { erro: "pedido inválido" }) }

  try {
    const { data: assinatura } = await db.from("assinaturas").select("plano, ativo_ate, cliente_stripe").eq("conta", usuario.id).maybeSingle()

    // Cliente no Stripe: um por conta, criado na primeira compra e guardado.
    let cliente = assinatura?.cliente_stripe as string | null
    async function garantirCliente() {
      if (cliente) return cliente
      const c = await stripe("customers", { email: usuario.email ?? "", "metadata[conta]": usuario.id }, "POST")
      cliente = c.id as string
      await db.from("assinaturas").upsert({ conta: usuario.id, cliente_stripe: cliente, atualizado_em: new Date().toISOString() })
      return cliente
    }

    if (pedido.acao === "portal") {
      if (!cliente) return responder(req, 400, { erro: "você ainda não tem compras: escolha um plano primeiro" })
      const p = await stripe("billing_portal/sessions", { customer: cliente, return_url: `${SITE}/conta.html`, locale: "auto" })
      return responder(req, 200, { url: p.url })
    }

    // Mercado Pago (Checkout Pro): preferência com o preço definido aqui no servidor.
    if (pedido.acao === "checkout" && pedido.provedor === "mercadopago") {
      const plano = pedido.plano as Plano
      if (!(plano in PLANOS)) return responder(req, 400, { erro: "plano inválido" })
      if (plano === "mensal") return responder(req, 400, { erro: "o Pro mensal é só no cartão (Stripe)" })
      if (assinatura?.plano === "vitalicio") return responder(req, 400, { erro: "você já tem o acesso vitalício" })
      const preferencia = await mercadoPago("checkout/preferences", {
        items: [{ id: plano, title: PLANOS[plano].nome, quantity: 1, currency_id: "BRL", unit_price: PLANOS[plano].valor / 100 }],
        payer: { email: usuario.email },
        external_reference: `${usuario.id}:${plano}`,
        metadata: { conta: usuario.id, plano },
        payment_methods: { installments: PARCELAS },
        back_urls: { success: `${SITE}/conta.html?pago=1`, pending: `${SITE}/conta.html?pendente=1`, failure: `${SITE}/conta.html?cancelado=1` },
        auto_return: "approved",
        notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercadopago-webhook`,
        statement_descriptor: "SPARK",
      }, "POST", crypto.randomUUID())
      return responder(req, 200, { url: preferencia.init_point })
    }

    if (pedido.acao === "checkout") {
      const plano = pedido.plano as Plano
      if (!(plano in PLANOS)) return responder(req, 400, { erro: "plano inválido" })
      if (assinatura?.plano === "vitalicio") return responder(req, 400, { erro: "você já tem o acesso vitalício" })
      const campos: Record<string, string> = {
        mode: PLANOS[plano].intervalo ? "subscription" : "payment",
        customer: await garantirCliente(),
        client_reference_id: usuario.id,
        "metadata[conta]": usuario.id,
        "metadata[plano]": plano,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "brl",
        "line_items[0][price_data][unit_amount]": String(PLANOS[plano].valor),
        "line_items[0][price_data][product_data][name]": PLANOS[plano].nome,
        success_url: `${SITE}/conta.html?pago=1`,
        cancel_url: `${SITE}/conta.html?cancelado=1`,
        locale: "auto",
        "customer_update[name]": "auto",
      }
      const intervalo = PLANOS[plano].intervalo
      if (intervalo) {
        campos["line_items[0][price_data][recurring][interval]"] = intervalo
        campos["subscription_data[metadata][conta]"] = usuario.id
      } else {
        // Vitalício: pagamento único. O Stripe no Brasil ainda não oferece parcelamento (ver docs/CONTAS-E-PAGAMENTOS.md).
        campos["payment_intent_data[metadata][conta]"] = usuario.id
      }
      const sessao = await stripe("checkout/sessions", campos)
      return responder(req, 200, { url: sessao.url })
    }

    return responder(req, 400, { erro: "ação inválida" })
  } catch (e) {
    return responder(req, 502, { erro: `pagamento indisponível: ${(e as Error).message}` })
  }
})
