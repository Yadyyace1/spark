// Peças comuns do conector e do agente na nuvem.
import { admin } from "./comum.ts"

const db = admin()

/** Chama uma função agente_* do banco (só o servidor pode). Todas devolvem um JSON. */
export async function banco<T = Record<string, unknown>>(nome: string, campos: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db.rpc(nome, campos)
  if (error) throw new Error(`${nome}: ${error.message}`)
  return data as T
}

/** Quem é o dono de um token do Supabase Auth: a sessão do site ou o Claude conectado pelo OAuth. */
export async function donoDoToken(token: string): Promise<string | null> {
  const { data, error } = await db.auth.getUser(token)
  // Só uma recusa do Auth quer dizer "token inválido". Se o Auth não respondeu, quem chamou devolve 503.
  if (error && !(error.status && error.status >= 400 && error.status < 500)) throw error
  return data?.user?.id ?? null
}

export async function resumo(texto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

/** Endereço público do conector. Precisa ser igual ao que a pessoa cola no Claude (CONECTOR_URL, se houver domínio próprio). */
export const CONECTOR = Deno.env.get("CONECTOR_URL") ?? `${Deno.env.get("SUPABASE_URL")}/functions/v1/conector`
