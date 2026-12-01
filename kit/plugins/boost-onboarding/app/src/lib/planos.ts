// Plano grátis × Pro (regras em dados/planos.json, as mesmas que o servidor usa).
// A tela marca com cadeado o que é do Pro; o servidor é quem garante, tirando da instalação o que a conta não tem.
import { createContext, useContext } from "react"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Item } from "./tipos"

export type RegrasPlanos = {
  site_planos: string
  itens: { gratis: string[]; pro: string[] }
  skills_gratis: string[]
  economia_gratis: string[]
}

/** Item do catálogo que só o Pro instala. */
export function itemPro(r: RegrasPlanos | null, i: Item): boolean {
  if (!r || i.tipo === "requisito" || r.itens.gratis.includes(i.id)) return false
  if (r.itens.pro.includes(i.id)) return true
  if (i.kit) return false
  if ((i.passos ?? []).some((p) => p.tipo === "segredo" || p.tipo === "login")) return true
  if ((i.custo?.tipo ?? "gratis") !== "gratis") return true
  return i.tipo === "nativo"
}

export type EstadoPlano = {
  /** true = libera tudo (Pro ativo, vitalício, ou Spark sem contas, como na consultoria). */
  pro: boolean
  /** "gratis" | "mensal" | "anual" | "vitalicio" | "" (sem contas) */
  nome: string
  regras: RegrasPlanos | null
  bloqueadoItem: (i: Item) => boolean
  bloqueadaSkill: (id: string) => boolean
  bloqueadaEconomia: (valor: string) => boolean
  /** Abre a página de planos (assinar o Pro). */
  assinar: () => void
}

export function criarEstado(pro: boolean, nome: string, regras: RegrasPlanos | null, site?: string): EstadoPlano {
  const livre = pro || !regras
  return {
    pro: livre, nome, regras,
    bloqueadoItem: (i) => !livre && itemPro(regras, i),
    bloqueadaSkill: (id) => !livre && !regras!.skills_gratis.includes(id),
    bloqueadaEconomia: (v) => !livre && !regras!.economia_gratis.includes(v),
    assinar: () => { if (site) window.open(`${site.replace(/\/$/, "")}${regras?.site_planos ?? "/conta.html"}`, "_blank", "noopener") },
  }
}

/** Plano da conta logada (a RLS só deixa ler a própria assinatura). */
export async function lerPlano(sb: SupabaseClient): Promise<{ pro: boolean; nome: string }> {
  const { data } = await sb.from("assinaturas").select("plano, ativo_ate").maybeSingle()
  const plano = data?.plano ?? ""
  const valeAte = data?.ativo_ate ? new Date(data.ativo_ate) : null
  const pro = plano === "vitalicio" || ((plano === "anual" || plano === "mensal") && !!valeAte && valeAte > new Date())
  return { pro, nome: pro ? plano : "gratis" }
}

export const PlanoContexto = createContext<EstadoPlano>(criarEstado(true, "", null))
export const usePlano = () => useContext(PlanoContexto)
