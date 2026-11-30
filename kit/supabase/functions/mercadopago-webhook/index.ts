// Função "mercadopago-webhook": o Mercado Pago avisa aqui quando um pagamento muda de situação.
// 1. Confere a assinatura do aviso (cabeçalho x-signature, com a chave secreta MP_WEBHOOK_SECRET).
// 2. Não confia no aviso: busca o pagamento na API do Mercado Pago e confere situação, valor e moeda.
// 3. Ignora avisos repetidos e atualiza public.assinaturas.
import { admin, maisUmAno, mercadoPago, PLANOS, type Plano } from "../_shared/comum.ts"

const TOLERANCIA = 600 // segundos

async function hmacHex(segredo: string, texto: string) {
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(texto))), (b) => b.toString(16).padStart(2, "0")).join("")
}
const iguais = (a: string, b: string) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0

/** Assinatura do Mercado Pago: v1 = HMAC-SHA256("id:<data.id>;request-id:<x-request-id>;ts:<ts>;"). */
async function avisoValido(req: Request, idDado: string): Promise<boolean> {
  const segredo = Deno.env.get("MP_WEBHOOK_SECRET")
  const cabecalho = req.headers.get("x-signature")
  if (!segredo || !cabecalho) return false
  const partes = Object.fromEntries(cabecalho.split(",").map((p) => p.trim().split("=") as [string, string]))
  const ts = partes.ts, v1 = partes.v1
  if (!ts || !v1) return false
  // O ts vem em segundos (ou milissegundos, em algumas contas): confere que é recente.
  const segundos = ts.length > 11 ? Number(ts) / 1000 : Number(ts)
  if (!segundos || Math.abs(Date.now() / 1000 - segundos) > TOLERANCIA) return false
  const pedido = req.headers.get("x-request-id")
  let manifesto = ""
  if (idDado) manifesto += `id:${/^[a-z0-9]+$/i.test(idDado) ? idDado.toLowerCase() : idDado};`
  if (pedido) manifesto += `request-id:${pedido};`
  manifesto += `ts:${ts};`
  return iguais(await hmacHex(segredo, manifesto), v1)
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("use POST", { status: 405 })
  const url = new URL(req.url)
  const corpo = await req.json().catch(() => ({}))
  const tipo = url.searchParams.get("type") ?? corpo.type ?? ""
  const idDado = url.searchParams.get("data.id") ?? String(corpo?.data?.id ?? "")
  if (!(await avisoValido(req, idDado))) return new Response("assinatura inválida", { status: 400 })
  if (tipo !== "payment" || !idDado) return new Response("ok (ignorado)", { status: 200 })

  const db = admin()
  try {
    // A fonte da verdade é a API, não o aviso.
    const pg = await mercadoPago(`v1/payments/${encodeURIComponent(idDado)}`)
    const [conta, plano] = String(pg.external_reference ?? "").split(":") as [string, Plano]
    if (!conta || !(plano in PLANOS)) return new Response("ok (sem referência do Spark)", { status: 200 })

    // Um aviso por pagamento e situação (aprovado, estornado...).
    const chave = `mp:${pg.id}:${pg.status}`
    const { error: repetido } = await db.from("eventos_pagamento").insert({ id: chave })
    if (repetido) return new Response("ok (já processado)", { status: 200 })

    try {
      const { data: atual } = await db.from("assinaturas").select("plano, ativo_ate, origem").eq("conta", conta).maybeSingle()
      const agora = new Date().toISOString()
      if (pg.status === "approved") {
        // Confere valor e moeda: o pagamento tem que ser do preço do plano.
        const valorOk = pg.currency_id === "BRL" && Math.round(Number(pg.transaction_amount) * 100) >= PLANOS[plano].valor
        if (!valorOk) return new Response("ok (valor diferente do plano; nada liberado)", { status: 200 })
        if (plano === "vitalicio") {
          await db.from("assinaturas").upsert({ conta, plano: "vitalicio", ativo_ate: null, origem: "mercadopago", atualizado_em: agora })
        } else if (atual?.plano !== "vitalicio") {
          const ate = atual?.plano === "anual" ? maisUmAno(atual.ativo_ate) : maisUmAno(null)
          await db.from("assinaturas").upsert({ conta, plano: "anual", ativo_ate: ate, origem: "mercadopago", atualizado_em: agora })
        }
      } else if ((pg.status === "refunded" || pg.status === "charged_back") && atual?.origem === "mercadopago" && atual.plano === plano) {
        await db.from("assinaturas").upsert({ conta, plano: "", ativo_ate: null, origem: "", atualizado_em: agora })
      }
    } catch (e) {
      await db.from("eventos_pagamento").delete().eq("id", chave) // o Mercado Pago tenta de novo
      throw e
    }
  } catch (e) {
    return new Response(`erro: ${(e as Error).message}`, { status: 500 })
  }
  return new Response("ok", { status: 200 })
})
