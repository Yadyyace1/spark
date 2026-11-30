// Função "pagamento": abre o Checkout do Stripe para assinar um plano, ou o Portal do Stripe para trocar o cartão,
// ver as faturas e cancelar. Quem chama precisa estar logado (o token da sessão vai no Authorization).
// Os dados do cartão nunca passam pelo Spark: a pessoa digita direto nas páginas do Stripe.
import { admin, PLANOS, type Plano, SITE, stripe, responder, cors } from "../_shared/comum.ts"

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== "POST") return responder(req, 405, { erro: "use POST" })
  if (!SITE) return responder(req, 503, { erro: "a venda ainda não foi ligada (falta SITE_URL)" })

  // Quem é: confere o token da sessão no Supabase Auth.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
  const db = admin()
  const { data: quem, error: erroUsuario } = await db.auth.getUser(token)
  if (erroUsuario || !quem.user) return responder(req, 401, { erro: "entre de novo" })
  const usuario = quem.user

  let pedido: { acao?: string; plano?: string }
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
      const p = await stripe("billing_portal/sessions", { customer: cliente, return_url: `${SITE}/conta.html`, locale: "pt-BR" })
      return responder(req, 200, { url: p.url })
    }

    if (pedido.acao === "checkout") {
      const plano = pedido.plano as Plano
      if (!(plano in PLANOS)) return responder(req, 400, { erro: "plano inválido" })
      if (assinatura?.plano === "vitalicio") return responder(req, 400, { erro: "você já tem o acesso vitalício" })
      const campos: Record<string, string> = {
        mode: plano === "anual" ? "subscription" : "payment",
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
        locale: "pt-BR",
        "customer_update[name]": "auto",
      }
      if (plano === "anual") {
        campos["line_items[0][price_data][recurring][interval]"] = "year"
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
