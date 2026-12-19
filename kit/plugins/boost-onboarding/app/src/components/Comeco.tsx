import { useEffect, useMemo, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowRight, Check, Clock, ExternalLink, KeyRound, ListChecks, Loader2, Lock, SkipForward, Zap } from "lucide-react"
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
import { iconeCategoria } from "@/lib/icones"
import { avisarPro } from "./Pro"
import { Faisca } from "./Logo"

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

/** Confere o formato antes de gravar. Devolve o problema, ou null. */
function problemaNaChave(v: string) {
  if (/\s/.test(v)) return "A chave não tem espaços: confira se copiou só ela."
  if (v.length < 12) return "Essa chave parece curta demais: confira se copiou inteira."
  return null
}

/**
 * Chaves de API como uma missão curta: a pessoa toca nos serviços que usa e resolve um por vez
 * (abre a página, copia, cola). Colar já salva, e cada chave salva solta faíscas.
 */
function ChavesNoComeco({ itens, sistema }: { itens: Item[]; sistema: string }) {
  const plano = usePlano()
  const chaves = useMemo(() => chavesDoCatalogo(itens), [itens])
  const [salvas, setSalvas] = useState<Record<string, boolean>>({})
  // A fila da missão (variáveis), a posição nela e o que já foi pulado.
  const [fila, setFila] = useState<string[] | null>(null)
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set())
  const [pos, setPos] = useState(0)
  const [valor, setValor] = useState("")
  const [salvando, setSalvando] = useState(false)
  const [festa, setFesta] = useState(0)

  // O servidor diz só quais já estão salvas (sim ou não), nunca o valor.
  useEffect(() => { pegar<Record<string, boolean>>("segredos").then((s) => { if (s) setSalvas(s) }) }, [])
  const atual = fila ? chaves.find((c) => c.variavel === fila[pos]) : undefined

  if (!chaves.length) return null
  const nSalvas = chaves.filter((c) => salvas[c.variavel]).length

  function comecar() {
    const lista = chaves.filter((c) => marcadas.has(c.variavel) && !salvas[c.variavel]).map((c) => c.variavel)
    if (!lista.length) return
    setFila(lista)
    setPos(0)
    setValor("")
  }
  const proxima = () => { setValor(""); setPos((p) => p + 1) }

  async function salvar(bruto: string) {
    if (!atual || salvando) return
    const v = bruto.trim()
    if (!v) return toast.error("Cole a chave antes de salvar.")
    const problema = problemaNaChave(v)
    if (problema) return toast.error(problema)
    setSalvando(true)
    try {
      const r = await postar<{ ok: boolean; aviso?: string }>("segredo", { nome: atual.variavel, valor: v })
      if (!r.ok) throw new Error(r.aviso ?? "Tente de novo em instantes.")
      setSalvas((s) => ({ ...s, [atual.variavel]: true }))
      setFesta((n) => n + 1)
      toast.success(`${atual.variavel} salva no seu computador`)
      window.setTimeout(proxima, 700)
    } catch (e) {
      toast.error("Não consegui salvar", { description: (e as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  const terminou = !!fila && pos >= fila.length
  return (
    <section className="relative space-y-4" aria-labelledby="t-chaves">
      <AnimatePresence>{festa > 0 && <Estouro key={festa} />}</AnimatePresence>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="t-chaves" className="flex flex-wrap items-center gap-2 text-base font-medium">
            <KeyRound className="size-4 text-primary" /> Chaves de API <Badge variant="outline">opcional</Badge>
            <Ajuda titulo="Onde fica a chave">{sistema === "win"
              ? "A chave é salva como variável do Windows, só no seu usuário deste computador. Ela não vai para o chat, para o Claude nem para a internet: só o programa que precisa dela lê."
              : "A chave fica só neste computador, num arquivo que só o seu usuário consegue ler (~/.config/spark/segredos.sh), e vai direto para a configuração do conector. Ela não passa pelo chat nem pelo Claude: só o programa que precisa dela lê."}</Ajuda>
          </h2>
          <p className="text-sm text-muted-foreground">Usa algum destes? Toque nos seus e cole a chave de cada um, uma por vez. Não tem? Pode pular: cada item pede de novo na instalação.</p>
        </div>
        {/* o placar: uma faísca por chave salva */}
        <div className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5" title="Chaves salvas">
          {chaves.map((c) => (
            <Faisca key={c.variavel} className={cn("size-4 transition-all duration-500", salvas[c.variavel] ? "scale-110 text-primary" : "text-muted-foreground/30")} />
          ))}
          <span className="ml-1 text-sm tabular-nums text-muted-foreground"><span className="font-medium text-foreground">{nSalvas}</span>/{chaves.length}</span>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {!fila || terminou ? (
          // 1. Escolher os serviços (ou, no fim, o resumo com a opção de pôr mais um)
          <motion.div key="escolher" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
            {terminou && (
              <div className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/[0.06] p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary"><Check className="size-5" /></span>
                <div className="text-sm"><div className="font-medium">Chaves prontas!</div><div className="text-muted-foreground">Esses itens vão instalar sem parar para pedir nada.</div></div>
              </div>
            )}
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
              {chaves.map((c) => {
                const bloqueado = plano.bloqueadoItem(c.item)
                const salva = salvas[c.variavel]
                const on = marcadas.has(c.variavel) && !salva
                const Icone = iconeCategoria(c.item.categoria)
                return (
                  <button key={c.variavel} type="button" aria-pressed={on} disabled={salva}
                    onClick={() => bloqueado ? avisarPro(plano, c.item.nome) : setMarcadas((m) => { const n = new Set(m); if (n.has(c.variavel)) n.delete(c.variavel); else n.add(c.variavel); return n })}
                    className={cn("flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-all outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-default",
                      on && "border-primary bg-primary/[0.06] ring-1 ring-primary/40", salva && "border-emerald-500/40 opacity-80 hover:border-emerald-500/40")}>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", (on || salva) && "bg-primary/15 text-primary")}><Icone className="size-4" /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium" title={c.item.nome}>{c.item.nome}</span>
                    {salva ? <Check className="size-4 shrink-0 text-emerald-500" aria-label="salva" />
                      : bloqueado ? <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                      : on && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3" /></span>}
                  </button>
                )
              })}
            </div>
            {[...marcadas].some((v) => !salvas[v]) && (
              <Button onClick={comecar}><Zap /> Começar <span className="tabular-nums">({[...marcadas].filter((v) => !salvas[v]).length})</span></Button>
            )}
          </motion.div>
        ) : atual && (
          // 2. Um serviço por vez
          <motion.div key={atual.variavel} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="relative overflow-hidden rounded-2xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              {fila.map((v, i) => <span key={v} className={cn("h-1.5 flex-1 rounded-full transition-colors", i < pos || salvas[v] ? "bg-primary" : i === pos ? "bg-primary/40" : "bg-muted")} />)}
              <span className="ml-2 text-xs tabular-nums text-muted-foreground">{pos + 1}/{fila.length}</span>
            </div>
            <div className="mb-4 flex items-center gap-3">
              {(() => { const Icone = iconeCategoria(atual.item.categoria); return <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary"><Icone className="size-5" /></span> })()}
              <div className="min-w-0">
                <div className="truncate text-lg font-medium">{atual.item.nome}</div>
                <code className="text-xs text-muted-foreground">{atual.variavel}</code>
              </div>
            </div>
            <ol className="space-y-3">
              <Passo n={1} feito={false} titulo="Abra a página da chave">
                {atual.link
                  ? <Button size="sm" variant="outline" asChild><a href={atual.link} target="_blank" rel="noreferrer"><ExternalLink /> Abrir a página</a></Button>
                  : null}
              </Passo>
              <Passo n={2} feito={false} titulo="Crie uma chave e copie">
                <p className="text-xs text-muted-foreground">{atual.como}</p>
              </Passo>
              <Passo n={3} feito={!!salvas[atual.variavel]} titulo="Cole aqui: ela salva sozinha">
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void salvar(valor) }}>
                  <Input autoFocus type="password" autoComplete="off" placeholder="Cole a chave aqui" aria-label={`Chave ${atual.variavel}`} value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    onPaste={(e) => { const colado = e.clipboardData.getData("text").trim(); if (colado && !problemaNaChave(colado)) { e.preventDefault(); setValor(colado); void salvar(colado) } }}
                    className="h-9" disabled={salvando || !!salvas[atual.variavel]} />
                  <Button type="submit" disabled={salvando || !!salvas[atual.variavel]}>{salvando ? <Loader2 className="animate-spin" /> : salvas[atual.variavel] ? <Check /> : <ArrowRight />}Salvar</Button>
                </form>
              </Passo>
            </ol>
            <div className="mt-4 flex justify-end">
              <Button size="sm" variant="ghost" onClick={proxima} disabled={salvando}><SkipForward /> Pular esta</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function Passo({ n, titulo, feito, children }: { n: number; titulo: string; feito: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums", feito ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground")}>{feito ? <Check className="size-3.5" /> : n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="text-sm font-medium">{titulo}</div>
        {children}
      </div>
    </li>
  )
}

/** Faíscas que estouram do cartão quando a chave é salva. */
function Estouro() {
  return (
    <div className="pointer-events-none absolute right-16 top-14 z-10">
      {Array.from({ length: 10 }).map((_, k) => {
        const ang = (k / 10) * Math.PI * 2
        return (
          <motion.span key={k} className="absolute text-primary" initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
            animate={{ x: Math.cos(ang) * 60, y: Math.sin(ang) * 40 - 20, opacity: 0, scale: 1.2 }} transition={{ duration: 0.7, ease: "easeOut" }}>
            <Faisca className="size-3.5" />
          </motion.span>
        )
      })}
    </div>
  )
}
