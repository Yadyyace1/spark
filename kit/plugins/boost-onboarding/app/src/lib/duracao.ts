// As 3 versões do onboarding: a pessoa escolhe quanto tempo quer gastar e o número de perguntas se ajusta.
// Cada pergunta de dados/perguntas.json diz, em "duracao", a versão mais curta em que aparece
// (sem o campo = aparece em todas). As obrigatórias aparecem sempre, para a recomendação funcionar.
import type { Etapa, Pergunta, Perguntas } from "./tipos"

export type Duracao = "rapida" | "normal" | "completa"

export const OBRIGATORIAS = ["area", "nivel", "preferencia", "economia", "sensivel"]

export const DURACOES: { id: Duracao; nome: string; descricao: string }[] = [
  { id: "rapida", nome: "Rápida", descricao: "Só o essencial para recomendar bem. Dá para completar depois." },
  { id: "normal", nome: "Normal", descricao: "O equilíbrio: as perguntas que mais mudam a recomendação." },
  { id: "completa", nome: "Completa", descricao: "Tudo: o Claude te conhece de verdade e o seu CLAUDE.md sai mais completo." },
]

const ORDEM: Record<Duracao, number> = { rapida: 0, normal: 1, completa: 2 }

export const ehDuracao = (v: unknown): v is Duracao => typeof v === "string" && v in ORDEM

export function entra(q: Pergunta, d: Duracao) {
  return OBRIGATORIAS.includes(q.id) || ORDEM[q.duracao ?? "rapida"] <= ORDEM[d]
}

/** As etapas de perguntas desta versão (as que ficam sem pergunta somem). */
export function etapasDa(p: Perguntas, d: Duracao): Etapa[] {
  return p.etapas.map((e) => ({ ...e, perguntas: e.perguntas.filter((q) => entra(q, d)) })).filter((e) => e.perguntas.length)
}

export const contarPerguntas = (p: Perguntas, d: Duracao) => etapasDa(p, d).reduce((n, e) => n + e.perguntas.length, 0)

/** Uns 25 segundos por pergunta. */
export const minutos = (n: number) => Math.max(1, Math.round(n * 0.4))
