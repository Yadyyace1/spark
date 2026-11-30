// Função "stripe-webhook": o Stripe avisa aqui quando um pagamento cai, uma assinatura renova ou é cancelada.
// Confere a assinatura do aviso (STRIPE_WEBHOOK_SECRET), ignora avisos repetidos e atualiza public.assinaturas.
import { admin, validade } from "../_shared/comum.ts"

const TOLERANCIA = 300 // segundos

async function avisoValido(bruto: string, cabecalho: string | null): Promise<boolean> {
  const segredo = Deno.env.get("STRIPE_WEBHOOK_SECRET")
  if (!segredo || !cabecalho) return false
  const partes = Object.fromEntries(cabecalho.split(",").map((p) => p.split("=") as [string, string]))
  const t = Number(partes.t)
  const assinaturas = cabecalho.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3))
  if (!t || !assinaturas.length || Math.abs(Date.now() / 1000 - t) > TOLERANCIA) return false
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(`${t}.${bruto}`)))
  const esperado = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("")
  // comparação em tempo constante
  return assinaturas.some((a) => a.length === esperado.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ esperado.charCodeAt(i)), 0) === 0)
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("use POST", { status: 405 })
  const bruto = await req.text()
  if (!(await avisoValido(bruto, req.headers.get("Stripe-Signature")))) return new Response("assinatura inválida", { status: 400 })

  const ev = JSON.parse(bruto)
  const db = admin()
  // Aviso repetido? (o Stripe reenvia quando não recebe resposta a tempo)
  const { error: repetido } = await db.from("eventos_pagamento").insert({ id: ev.id })
  if (repetido) return new Response("ok (já processado)", { status: 200 })

  const o = ev.data?.object ?? {}
  const agora = new Date().toISOString()
  async function gravar(conta: string, mudancas: Record<string, unknown>) {
    await db.from("assinaturas").upsert({ conta, ...mudancas, atualizado_em: agora })
  }
  async function contaDoCliente(cliente: string): Promise<{ conta: string; plano: string; origem: string } | null> {
    const { data } = await db.from("assinaturas").select("conta, plano, origem").eq("cliente_stripe", cliente).maybeSingle()
    return data
  }

  try {
    switch (ev.type) {
      // Compra concluída (cartão na hora; Pix e boleto chegam depois, em async_payment_succeeded)
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        if (o.payment_status !== "paid") break
        const conta = o.metadata?.conta, plano = o.metadata?.plano
        if (!conta) break
        if (plano === "vitalicio") await gravar(conta, { plano: "vitalicio", ativo_ate: null, origem: "stripe", cliente_stripe: o.customer ?? undefined })
        if (plano === "anual" || plano === "mensal") {
          const atual = await db.from("assinaturas").select("plano").eq("conta", conta).maybeSingle()
          if (atual.data?.plano !== "vitalicio") await gravar(conta, { plano, ativo_ate: validade(plano), origem: "stripe", cliente_stripe: o.customer ?? undefined })
        }
        break
      }
      // Renovação do Pro (mensal ou anual)
      case "invoice.paid": {
        if (o.billing_reason !== "subscription_cycle" || !o.customer) break
        const c = await contaDoCliente(o.customer)
        if (c && (c.plano === "anual" || c.plano === "mensal")) await gravar(c.conta, { plano: c.plano, ativo_ate: validade(c.plano), origem: "stripe" })
        break
      }
      // Assinatura cancelada (pela pessoa no Portal, ou por falta de pagamento): volta para o grátis
      case "customer.subscription.deleted": {
        if (!o.customer) break
        const c = await contaDoCliente(o.customer)
        if (c && (c.plano === "anual" || c.plano === "mensal") && c.origem === "stripe") await gravar(c.conta, { plano: "", ativo_ate: null, origem: "" })
        break
      }
      // Estorno do vitalício
      case "charge.refunded": {
        if (!o.customer || !o.refunded) break
        const c = await contaDoCliente(o.customer)
        if (c && c.plano === "vitalicio" && c.origem === "stripe") await gravar(c.conta, { plano: "", ativo_ate: null, origem: "" })
        break
      }
    }
  } catch (e) {
    // Desfaz a marca de "processado" para o Stripe tentar de novo.
    await db.from("eventos_pagamento").delete().eq("id", ev.id)
    return new Response(`erro: ${(e as Error).message}`, { status: 500 })
  }
  return new Response("ok", { status: 200 })
})
