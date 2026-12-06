import { useEffect, useMemo, useState } from "react"
import { Check, Clock, ExternalLink, KeyRound, ListChecks, Loader2, Zap } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { pegar, postar } from "@/lib/api"
import { usePlano } from "@/lib/planos"
import { DURACOES, contarPerguntas, minutos, type Duracao } from "@/lib/duracao"
import type { Item, Perguntas } from "@/lib/tipos"
import { Ajuda } from "./Ajuda"
import { LINKS } from "@/lib/links"
import { SeloPro, avisarPro } from "./Pro"

const ICONES: Record<Duracao, typeof Zap> = { rapida: Zap, normal: Clock, completa: ListChecks }

type Props = { perguntas: Perguntas; itens: Item[]; duracao: Duracao; setDuracao: (d: Duracao) => void; sistema: string }

/** Primeira etapa: quanto tempo a pessoa quer gastar e, se ela já tiver, as chaves de API. */
export function Comeco({ perguntas, itens, duracao, setDuracao, sistema }: Props) {
  return (
    <div className="max-w-4xl space-y-12">
      <section className="space-y-4" aria-labelledby="t-duracao">
        <div className="space-y-1">
          <h2 id="t-duracao" className="text-base font-medium">Quanto tempo você quer gastar?</h2>
          <p className="text-sm text-muted-foreground">O número de perguntas se ajusta. Dá para trocar depois, e as respostas ficam guardadas.</p>
        </div>
        <div role="radiogroup" aria-labelledby="t-duracao" className="grid gap-3 sm:grid-cols-3">
          {DURACOES.map((d) => {
            const n = contarPerguntas(perguntas, d.id)
            const Icone = ICONES[d.id]
            const marcada = d.id === duracao
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={marcada}
                onClick={() => setDuracao(d.id)}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  marcada && "border-primary bg-primary/[0.06] ring-1 ring-primary/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground transition-colors", marcada && "bg-primary/15 text-primary")}>
                    <Icone className="size-5" />
                  </span>
                  {marcada
                    ? <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3.5" /></span>
                    : d.id === "normal" && <Badge variant="secondary">Recomendada</Badge>}
                </div>
                <div>
                  <div className="font-medium">{d.nome}</div>
                  <div className="text-sm text-muted-foreground">
                    <span className="tabular-nums">~{minutos(n)} min</span> · <span className="tabular-nums">{n}</span> <span>perguntas</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{d.descricao}</p>
              </button>
            )
          })}
        </div>
      </section>

      <ChavesNoComeco itens={itens} sistema={sistema} />
    </div>
  )
}

type Chave = { item: Item; variavel: string; como: string; link?: string }

/** Os serviços do catálogo que pedem uma chave (passo "segredo"), com o jeito de pegar e o link, se houver. */
function chavesDoCatalogo(itens: Item[]): Chave[] {
  return itens.filter((i) => i.tipo !== "requisito").flatMap((item) => {
    const passos = item.passos ?? []
    const k = passos.findIndex((p) => p.tipo === "segredo" && p.var)
    if (k < 0) return []
    const antes = passos.slice(0, k).filter((p) => p.tipo === "manual" || p.tipo === "login").map((p) => p.texto ?? "")
    const como = (antes.length ? antes : [passos[k].texto ?? ""]).join(" ")
    const link = LINKS.find(([re]) => passos.some((p) => re.test(p.texto ?? "")))?.[1]
    return [{ item, variavel: passos[k].var!, como, link }]
  }).sort((a, b) => a.item.nome.localeCompare(b.item.nome))
}

function ChavesNoComeco({ itens, sistema }: { itens: Item[]; sistema: string }) {
  const plano = usePlano()
  const chaves = useMemo(() => chavesDoCatalogo(itens), [itens])
  const [salvas, setSalvas] = useState<Record<string, boolean>>({})
  const [valores, setValores] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState<string | null>(null)

  // O servidor diz só quais já estão salvas (sim ou não), nunca o valor.
  useEffect(() => { pegar<Record<string, boolean>>("segredos").then((s) => { if (s) setSalvas(s) }) }, [])

  if (!chaves.length) return null

  async function salvar(variavel: string) {
    const valor = valores[variavel]?.trim()
    if (!valor) return toast.error("Cole a chave antes de salvar.")
    setSalvando(variavel)
    try {
      const r = await postar<{ ok: boolean; aviso?: string }>("segredo", { nome: variavel, valor })
      if (!r.ok) throw new Error(r.aviso ?? "Tente de novo em instantes.")
      setSalvas((s) => ({ ...s, [variavel]: true }))
      setValores((v) => ({ ...v, [variavel]: "" }))
      toast.success(`${variavel} salva no seu computador`)
    } catch (e) {
      toast.error("Não consegui salvar", { description: (e as Error).message })
    } finally {
      setSalvando(null)
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="t-chaves">
      <div className="space-y-1">
        <h2 id="t-chaves" className="flex flex-wrap items-center gap-2 text-base font-medium">
          <KeyRound className="size-4 text-primary" /> Chaves de API <Badge variant="outline">opcional</Badge>
          <Ajuda titulo="Onde fica a chave">{sistema === "win"
            ? "A chave é salva como variável do Windows, só no seu usuário deste computador. Ela não vai para o chat, para o Claude nem para a internet: só o programa que precisa dela lê."
            : "A chave fica só neste computador, num arquivo que só o seu usuário consegue ler (~/.config/spark/segredos.sh), e vai direto para a configuração do conector. Ela não passa pelo chat nem pelo Claude: só o programa que precisa dela lê."}</Ajuda>
        </h2>
        <p className="text-sm text-muted-foreground">Já tem a chave de algum destes serviços? Cole agora: ela fica só no seu computador, nunca passa pelo chat, e o item instala sem parar para pedir. Não tem? Pode pular: o cartão de cada item pede de novo na instalação.</p>
      </div>
      <ul className="divide-y rounded-xl border bg-card">
        {chaves.map((c) => {
          const bloqueado = plano.bloqueadoItem(c.item)
          const salva = salvas[c.variavel]
          return (
            <li key={c.variavel} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.item.nome}</span>
                  <code className="text-xs text-muted-foreground">{c.variavel}</code>
                  {salva && <Badge variant="outline" className="border-emerald-500/40 text-emerald-500">salva</Badge>}
                  {bloqueado && <SeloPro />}
                </div>
                <p className="text-xs text-muted-foreground">{c.como}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 md:w-96 md:justify-end">
                {bloqueado ? (
                  <Button size="sm" variant="outline" onClick={() => avisarPro(plano, c.item.nome)}>Ver o Pro</Button>
                ) : !salva && (
                  <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); salvar(c.variavel) }}>
                    <Input type="password" autoComplete="off" placeholder="Cole a chave aqui" aria-label={`Chave ${c.variavel}`} value={valores[c.variavel] ?? ""}
                      onChange={(e) => setValores((v) => ({ ...v, [c.variavel]: e.target.value }))} className="h-9" />
                    <Button type="submit" disabled={salvando === c.variavel}>{salvando === c.variavel && <Loader2 className="animate-spin" />}Salvar</Button>
                  </form>
                )}
                {c.link && !bloqueado && (
                  <Button size="icon" variant="outline" asChild>
                    <a href={c.link} target="_blank" rel="noreferrer" title="Onde pegar a chave" aria-label="Onde pegar a chave"><ExternalLink /></a>
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
