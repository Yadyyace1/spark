// Peças comuns das funções de pagamento do Spark.
import { createClient } from "npm:@supabase/supabase-js@2.120.0"

/** Chave secreta do projeto (ignora a RLS): só aqui, no servidor. Aceita as chaves novas e a legada. */
function chaveSecreta(): string {
  const novas = Deno.env.get("SUPABASE_SECRET_KEYS")
  if (novas) return JSON.parse(novas).default
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
}
export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, chaveSecreta(), { auth: { persistSession: false, autoRefreshToken: false } })

/** Preços em centavos de real. Pro mensal: R$ 19,90 por mês. Pro anual: R$ 99,90 por ano. Vitalício: R$ 499,00 uma vez.
 *  O plano grátis não passa por aqui (é quem não tem plano). */
export const PLANOS = {
  mensal: { valor: 1990, nome: "Spark Pro · mensal", intervalo: "month" },
  anual: { valor: 9990, nome: "Spark Pro · anual", intervalo: "year" },
  vitalicio: { valor: 49900, nome: "Spark · acesso vitalício", intervalo: null },
} as const
export type Plano = keyof typeof PLANOS

/** Até quando um plano que renova vale depois de cada cobrança (com uns dias de folga para a renovação chegar). */
export const validade = (plano: "mensal" | "anual") => new Date(Date.now() + (plano === "mensal" ? 33 : 366) * 24 * 3600 * 1000).toISOString()

/** Endereço do site (página de conta), configurado nos segredos: SITE_URL=https://... */
export const SITE = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "")

/** Chamada à API do Stripe (formulário, como o Stripe pede), com a chave secreta guardada nos segredos. */
export async function stripe(caminho: string, campos: Record<string, string> = {}, metodo = "POST") {
  // O nome padrão é STRIPE_SECRET_KEY; "API STRIPE" é o nome usado no painel do projeto spark.
  const chave = Deno.env.get("STRIPE_SECRET_KEY") ?? Deno.env.get("API STRIPE") ?? Deno.env.get("API_STRIPE")
  if (!chave) throw new Error("a venda ainda não foi ligada (falta a chave do Stripe)")
  const r = await fetch(`https://api.stripe.com/v1/${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: metodo === "GET" ? undefined : new URLSearchParams(campos),
  })
  const dados = await r.json()
  if (!r.ok) throw new Error(dados?.error?.message ?? `Stripe respondeu ${r.status}`)
  return dados
}

const ORIGENS = (Deno.env.get("ORIGENS_PERMITIDAS") ?? SITE).split(",").map((s) => s.trim()).filter(Boolean)
export function cors(req: Request): Record<string, string> {
  const origem = req.headers.get("Origin") ?? ""
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0] ?? "",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  }
}
export function responder(req: Request, status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", ...cors(req) } })
}

/** Chamada à API do Mercado Pago (JSON), com o Access Token guardado nos segredos (MP_ACCESS_TOKEN). */
export async function mercadoPago(caminho: string, corpo?: unknown, metodo = corpo ? "POST" : "GET", chaveIdempotencia?: string) {
  const token = Deno.env.get("MP_ACCESS_TOKEN")
  if (!token) throw new Error("o Mercado Pago ainda não foi ligado (falta o Access Token)")
  const r = await fetch(`https://api.mercadopago.com/${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`, "Content-Type": "application/json",
      ...(chaveIdempotencia ? { "X-Idempotency-Key": chaveIdempotencia } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const dados = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(dados?.message ?? `Mercado Pago respondeu ${r.status}`)
  return dados
}

/** Até quantas parcelas o Mercado Pago oferece no cartão (segredo MP_PARCELAS; padrão 12). */
export const PARCELAS = Math.min(12, Math.max(1, Number(Deno.env.get("MP_PARCELAS") ?? 12) || 12))

/** Um ano a partir de agora (o plano anual vale até esta data; o webhook renova a cada cobrança). */
export const daquiUmAno = () => new Date(Date.now() + 366 * 24 * 3600 * 1000).toISOString()

/** Um ano depois da data em que o plano atual vence (renovar antes da hora não perde dias). */
export function maisUmAno(ativoAte: string | null | undefined) {
  const base = Math.max(Date.now(), ativoAte ? new Date(ativoAte).getTime() : 0)
  return new Date(base + 366 * 24 * 3600 * 1000).toISOString()
}

/** O token é de um aplicativo conectado pelo OAuth (o Claude), e não da sessão do site? Use só depois de conferir o token. */
export function deAplicativo(token: string): boolean {
  try { return !!JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).client_id } catch { return true }
}
