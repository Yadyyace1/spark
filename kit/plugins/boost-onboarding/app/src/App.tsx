import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, ClipboardCheck, Loader2, Clock, Moon, Palette, Rocket, RotateCcw, SlidersHorizontal, Sparkles, Sun, Wand2 } from "lucide-react"
import { Tabs as AbasPrimitivas } from "radix-ui"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { calcular, carregar, recomendar } from "@/lib/motor"
import { ICONE_ETAPA } from "@/lib/icones"
import { aplicarVisual, lerVisual, type Visual } from "@/lib/visual"
import type { Escolha } from "@/lib/descoberta"
import type { Ambiente, Avaliado, Catalogo, Item, Marca, Perguntas, Recomendacao as Rec, Respostas, Skill } from "@/lib/tipos"
import { Pergunta } from "@/components/Pergunta"
import { Recomendacao } from "@/components/Recomendacao"
import { ItemDetalhes } from "@/components/ItemDetalhes"
import { Resumo } from "@/components/Resumo"
import { Revisao } from "@/components/Revisao"
import { Personalizacao } from "@/components/Personalizacao"
import { Skills, skillsRecomendadas } from "@/components/Skills"
import { Aparencia, APARENCIA_PADRAO, sugestoesDeAtalho, type EscolhaAparencia, type IconeClaude, type TemaPreview } from "@/components/Aparencia"
import { GanhosPorCategoria, PerfilResumo } from "@/components/Visuais"
import { Instalacao } from "@/components/Instalacao"
import { postar } from "@/lib/api"
import { LogoSpark } from "@/components/Logo"
import { Suporte } from "@/components/Suporte"
import { Entrar, criarCliente, lerConta, type Conta, type ConfigContas } from "@/components/Entrar"
import type { SupabaseClient } from "@supabase/supabase-js"
import { pegar as pegarLocal } from "@/lib/api"
import { motion } from "motion/react"
import { Tutorial, tutorialJaVisto } from "@/components/Tutorial"
import { Avatar } from "@/lib/avatares"
import { SeletorIdioma } from "@/components/SeletorIdioma"
import { CircleHelp } from "lucide-react"
import { coresDoTema } from "@/components/SimulacaoClaude"
import { PlanoContexto, criarEstado, lerPlano, type EstadoPlano, type RegrasPlanos } from "@/lib/planos"
import { SeloPlano, avisarPro } from "@/components/Pro"
import { Comeco } from "@/components/Comeco"
import { DURACOES, OBRIGATORIAS, ehDuracao, etapasDa, type Duracao } from "@/lib/duracao"
import { idiomaAtual } from "@/lib/i18n"

const MEMORIA = "boost-onboarding-v2"
const vazia = (r: Respostas[string]) => r == null || r === "" || (Array.isArray(r) && !r.length)

type Dados = { catalogo: Catalogo; perguntas: Perguntas; marca: Marca; ambiente: Ambiente; temas: TemaPreview[]; icones: IconeClaude[]; skills: Skill[] }

export default function App() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [respostas, setRespostas] = useState<Respostas>({ orcamento: 50 })
  const [ap, setAp] = useState<EscolhaAparencia>(APARENCIA_PADRAO)
  const [visual, setVisualEstado] = useState<Visual>(() => lerVisual("#E0A33B"))
  const [etapa, setEtapa] = useState(0)
  // Começo (duração e chaves) vem antes das perguntas; a duração decide quantas perguntas aparecem.
  const [comeco, setComeco] = useState(true)
  const [duracao, setDuracao] = useState<Duracao>("normal")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [rec, setRec] = useState<Rec | null>(null)
  const [selecao, setSelecao] = useState<Set<string>>(new Set())
  const [escolhas, setEscolhas] = useState<Escolha[]>([])
  // Respostas e aparência da última recomendação: voltar e avançar sem mudar nada não refaz (nem apaga) a seleção.
  const assinaturaRec = useRef<string | null>(null)
  const [aberto, setAberto] = useState<Avaliado | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [instalando, setInstalando] = useState(false)
  const [skills, setSkills] = useState<Set<string> | null>(null)
  const [tutorial, setTutorial] = useState(() => !tutorialJaVisto())
  // Login: só quando o Spark tem contas no Supabase (config.json). undefined = ainda conferindo; null = sem contas.
  const [contas, setContas] = useState<{ sb: SupabaseClient | null; site?: string } | undefined>(undefined)
  const [conta, setConta] = useState<Conta | null>(null)
  // Plano da conta (grátis ou Pro). Sem contas (consultoria), libera tudo.
  const [regras, setRegras] = useState<RegrasPlanos | null>(null)
  const [plano, setPlano] = useState<{ pro: boolean; nome: string }>({ pro: true, nome: "" })
  useEffect(() => {
    pegarLocal<ConfigContas>("config.json").then(async (c) => {
      const sb = criarCliente(c ?? {})
      if (sb) {
        setRegras(await pegarLocal<RegrasPlanos>("dados/planos.json"))
        const atual = await lerConta(sb).catch(() => null)
        if (atual) { setConta(atual); setPlano(await lerPlano(sb).catch(() => ({ pro: false, nome: "gratis" }))) }
      }
      setContas({ sb, site: c?.site })
    }).catch(() => setContas({ sb: null }))
  }, [])
  const estadoPlano = useMemo(() => criarEstado(plano.pro, plano.nome, contas?.sb ? regras : null, contas?.site), [plano, regras, contas])
  async function entrou(c: Conta) {
    if (contas?.sb) setPlano(await lerPlano(contas.sb).catch(() => ({ pro: false, nome: "gratis" })))
    setConta(c)
    // O nome e o avatar da conta entram nas respostas, se a pessoa ainda não respondeu.
    setRespostas((r) => ({ ...r, nome: (r.nome as string) || c.nome || undefined, avatar: (r.avatar as string) || c.avatar || undefined }))
  }
  async function sair() {
    await contas?.sb?.auth.signOut().catch(() => undefined)
    setConta(null)
  }

  const setVisual = (v: Visual) => setVisualEstado(v)

  // Carrega catálogo, perguntas, marca, temas, ambiente e o perfil pré-preenchido (se o consultor mandou).
  useEffect(() => {
    carregar().then(({ catalogo, perguntas, marca, ambiente, preenchidas, temas, icones, skills }) => {
      const { _nota, ...pre } = preenchidas as Respostas & { _nota?: string }
      void _nota
      const salvo = JSON.parse(localStorage.getItem(MEMORIA) || "null")
      setRespostas({ orcamento: 50, ...pre, ...(salvo?.respostas ?? {}) })
      if (salvo?.ap) setAp({ ...APARENCIA_PADRAO, ...salvo.ap })
      const d: Duracao = ehDuracao(salvo?.duracao) ? salvo.duracao : "normal"
      setDuracao(d)
      if (salvo?.comecou) setComeco(false)
      if (salvo?.etapa) setEtapa(Math.min(salvo.etapa, etapasDa(perguntas, d).length))
      const v = lerVisual(marca?.cor ?? "#E0A33B")
      setVisualEstado(v)
      document.title = `${marca?.nome ?? "Claude"} · Onboarding`
      setDados({ catalogo, perguntas, marca, ambiente, temas, icones, skills })
      // Já confirmou e está instalando (recarregou a página ou trocou o idioma): volta direto para a instalação.
      pegarLocal<{ itens?: unknown[] | null }>("plano").then((p) => { if (p?.itens) setInstalando(true) })
    })
  }, [])

  // A tela usa as cores do tema escolhido (simula o app do Claude), ou o visual próprio do assistente.
  useEffect(() => {
    const t = visual.seguirTema !== false && ap.tema ? dados?.temas.find((x) => x.id === ap.tema) : undefined
    if (t && !t.claro && visual.modo === "claro") { aplicarVisual(visual); return }
    aplicarVisual(visual, t ? { ...coresDoTema(t, visual.modo), destaque: t.destaque } : null)
  }, [visual, ap.tema, dados])

  // As etapas de perguntas desta duração (viram abas); as que ficam sem pergunta somem.
  const etapas = useMemo(() => (dados ? etapasDa(dados.perguntas, duracao) : []), [dados, duracao])

  useEffect(() => {
    if (dados && !pronto) localStorage.setItem(MEMORIA, JSON.stringify({ respostas, ap, etapa: Math.min(etapa, etapas.length), duracao, comecou: !comeco }))
  }, [respostas, ap, etapa, dados, pronto, etapas, duracao, comeco])

  // Ao trocar de etapa, volta para o topo (depois de desenhar a etapa nova).
  useEffect(() => { window.scrollTo({ top: 0 }) }, [etapa, comeco])

  const nEtapas = dados ? etapas.length : 4
  const IDX_AP = nEtapas
  const IDX_REC = nEtapas + 1
  const IDX_DESC = nEtapas + 2
  const IDX_SKILLS = nEtapas + 3
  const IDX_REV = nEtapas + 4
  // As fases da barra lateral: o Começo, as Perguntas (em abas) e o resto do caminho.
  const titulos = ["Começo", "Perguntas", "Aparência", "Recomendação", "Personalização", "Skills", "Revisão"]
  const faseDaEtapa = etapa < nEtapas ? 1 : etapa - nEtapas + 2
  const fase = comeco ? 0 : faseDaEtapa
  const porId = useMemo(() => Object.fromEntries((dados?.catalogo.itens ?? []).map((i) => [i.id, i])) as Record<string, Item>, [dados])
  const avaliados = useMemo(() => (rec ? (Object.values(rec.grupos).flat() as Avaliado[]) : []), [rec])
  const todosAvaliados = useMemo(() => {
    if (!dados || !rec) return [] as Avaliado[]
    const ja = new Set(avaliados.map((a) => a.item.id))
    const resto = dados.catalogo.itens.filter((i) => i.tipo !== "requisito" && !ja.has(i.id))
      .map((item) => ({ item, nota: 0.5, motivos: [], avisos: item.aviso ? [item.aviso] : [], instalado: false }) as Avaliado)
    return [...avaliados, ...resto]
  }, [dados, rec, avaliados])
  const totais = useMemo(
    () => (dados && rec ? calcular([...selecao], dados.catalogo, dados.ambiente, { avaliados }) : null),
    [selecao, rec, dados, avaliados],
  )

  if (!dados || contas === undefined) {
    return <div className="grid min-h-screen place-items-center text-muted-foreground"><Loader2 className="size-6 animate-spin" /></div>
  }
  if (contas.sb && !conta) return <Entrar sb={contas.sb} site={contas.site} entrou={entrou} />

  const mudar = (id: string, v: Respostas[string]) => {
    setRespostas((r) => ({ ...r, [id]: v }))
    setErros((e) => ({ ...e, [id]: "" }))
  }

  const faltando = (i: number) => Object.fromEntries(
    (etapas[i]?.perguntas ?? []).filter((q) => OBRIGATORIAS.includes(q.id) && vazia(respostas[q.id])).map((q) => [q.id, "Escolha uma opção para continuar."]),
  )
  const respondida = (q: { id: string; tipo: string }) => q.tipo === "faixa" || !vazia(respostas[q.id])

  /** Confere a aba i; se faltar algo, abre essa aba e rola até a primeira pergunta sem resposta. */
  function validar(i = etapa) {
    if (i >= nEtapas) return true
    const novos = faltando(i)
    setErros(novos)
    if (!Object.keys(novos).length) return true
    if (i !== etapa) setEtapa(i)
    setTimeout(() => document.getElementById(`t-${Object.keys(novos)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60)
    return false
  }

  function trocarDuracao(d: Duracao) {
    // As abas mudam com a duração: recomeça pela primeira (as respostas ficam).
    setDuracao(d)
    setEtapa(0)
    setErros({})
  }

  function irParaFase(f: number) {
    if (f === 0) return setComeco(true)
    setComeco(false)
    irPara(f === 1 ? 0 : nEtapas + f - 2)
  }

  // Os itens de aparência entram como "essenciais" escolhidos pela pessoa, com o motivo dito.
  function itensAparencia(): Avaliado[] {
    const ids = [ap.tema || (dados!.icones.length && ap.icone && ap.icone !== "original") ? "boost-temas" : null, ap.painel ? "boost-painel" : null].filter(Boolean) as string[]
    return ids.map((id) => porId[id]).filter(Boolean).map((item) => ({ item, nota: 0, motivos: ["você escolheu na etapa Aparência"], avisos: [], instalado: false }))
  }

  function irPara(i: number) {
    const assinatura = JSON.stringify([respostas, ap.tema, ap.icone, ap.painel])
    if (i === IDX_REC && etapa < IDX_REC && (!rec || assinaturaRec.current !== assinatura)) {
      assinaturaRec.current = assinatura
      const r = recomendar({ ...respostas, aparencia: undefined }, dados!.catalogo, dados!.perguntas, dados!.ambiente)
      const extras = itensAparencia()
      r.grupos.essenciais = [...r.grupos.essenciais, ...extras]
      setRec(r)
      // No grátis, o que é do Pro aparece com cadeado, mas não vem marcado. O que a pessoa pegou na
      // Personalização continua marcado: as respostas mudaram, mas aquelas escolhas foram dela.
      const pegos = escolhas.filter((e) => e.quer).map((e) => e.id)
      setSelecao(new Set([...r.selecao, ...extras.map((e) => e.item.id), ...pegos].filter((id) => !porId[id] || !estadoPlano.bloqueadoItem(porId[id]))))
    }
    if (i === IDX_SKILLS && skills === null) setSkills(new Set(skillsRecomendadas(dados!.skills, respostas).filter((id) => !estadoPlano.bloqueadaSkill(id))))
    setEtapa(i)
  }

  function avancar() {
    if (comeco) { setComeco(false); setErros({}); return irPara(0) }
    if (etapa < nEtapas && !validar()) return
    // Saindo da última aba: confere as outras (dá para pular de aba em aba sem responder).
    if (etapa === nEtapas - 1) {
      const aba = etapas.findIndex((_, i) => Object.keys(faltando(i)).length)
      if (aba >= 0) { validar(aba); toast.error("Falta responder uma pergunta obrigatória.", { description: etapas[aba].titulo }); return }
    }
    if (etapa === IDX_AP && !ap.atalhos.length) setAp({ ...ap, atalhos: sugestoesDeAtalho(respostas).slice(0, 4) })
    irPara(etapa + 1)
  }

  function voltar() {
    if (!comeco && etapa === 0) return setComeco(true)
    irPara(etapa - 1)
  }

  function alternar(id: string) {
    if (!selecao.has(id) && porId[id] && estadoPlano.bloqueadoItem(porId[id])) { avisarPro(estadoPlano, porId[id].nome); return }
    setSelecao((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  // "Adicionar à seleção" nos Detalhes, durante a Personalização: conta como escolha (entra no inventário e o vibed aprende).
  function alternarDetalhe(id: string) {
    const tinha = selecao.has(id)
    alternar(id)
    if (etapa !== IDX_DESC) return
    if (tinha) setEscolhas((l) => l.filter((e) => e.id !== id))
    else if (!(porId[id] && estadoPlano.bloqueadoItem(porId[id]))) setEscolhas((l) => [...l.filter((e) => e.id !== id), { id, quer: true }])
  }

  async function confirmar() {
    if (!rec || !totais) return
    setEnviando(true)
    const desligados = avaliados.filter((a) => a.desligado && selecao.has(a.item.id)).map((a) => a.item.id)
    const corpo = {
      respostas: { ...respostas, aparencia: ap },
      duracao,
      selecao: [...selecao],
      skills: [...(skills ?? [])],
      requisitos: totais.requisitos,
      desligados,
      descoberta: escolhas,
      totais: totais.totais,
      teto_tokens: rec.teto,
      sistema: dados!.ambiente.sistema || "win",
      idioma_tela: idiomaAtual(), // o CLAUDE.md responde no idioma em que a pessoa usou o assistente
      // O servidor confere o plano com o Supabase por este acesso e tira o que for do Pro, se a conta não tiver.
      acesso: contas?.sb ? (await contas.sb.auth.getSession()).data.session?.access_token ?? "" : undefined,
    }
    try {
      const r = await postar<{ instalar?: boolean }>("confirmar", corpo)
      localStorage.removeItem(MEMORIA)
      if (r.instalar) setInstalando(true)
      else setPronto(true)
    } catch {
      toast.error("Não consegui falar com o Claude", { description: "Ele ainda está aberto? Tente de novo em instantes." })
    } finally {
      setEnviando(false)
    }
  }

  function recomecar() {
    localStorage.removeItem(MEMORIA)
    location.reload()
  }

  const nome = typeof respostas.nome === "string" && respostas.nome ? respostas.nome : ""
  const usuario = { nome, avatar: respostas.avatar as string | undefined }
  const orcamento = Number(respostas.orcamento ?? 0)
  const itensSelecionados = [...(totais?.requisitos ?? []), ...selecao].map((id) => porId[id]).filter(Boolean)
  const categorias = [...new Set(dados.catalogo.itens.filter((i) => i.tipo !== "requisito").map((i) => i.categoria))]
  const IconeEtapa = comeco ? Rocket : etapa < nEtapas ? ICONE_ETAPA[etapas[etapa].icone ?? ""] ?? Bot : [Palette, Wand2, SlidersHorizontal, Sparkles, ClipboardCheck][etapa - nEtapas]
  const nomeDuracao = DURACOES.find((d) => d.id === duracao)?.nome
  const SUBTITULOS: Record<number, string> = {
    [IDX_AP]: "Escolha a cara do seu Claude: o tema do app, a tela inicial como dashboard e o visual desta tela.",
    [IDX_REC]: "Montada a partir das suas respostas. Clique num cartão para marcar ou desmarcar, e em Detalhes para ver como é instalado.",
    [IDX_DESC]: "Filtre o catálogo inteiro e dê Spark no que quiser. O vibed aprende com cada escolha, e o inventário à direita guarda os extras.",
    [IDX_SKILLS]: "Skills são receitas prontas que o Claude segue: roteiro, legenda, e-mail, estudo... Marque as que fazem sentido para você. Depois é só digitar / e o nome.",
    [IDX_REV]: "É isto que vai acontecer. Nada é instalado sem o seu OK, e senhas e chaves nunca passam pelo chat.",
  }

  if (instalando) {
    return (
      <Casca plano={estadoPlano} marca={dados.marca} visual={visual} setVisual={setVisual} usuario={usuario} abrirTutorial={() => setTutorial(true)} sair={conta ? sair : undefined}>
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 lg:px-8">
          <header className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Instalação</h1>
            <p className="max-w-2xl text-muted-foreground">Comece pelos automáticos. Os itens que pedem uma chave ou um login esperam você: cada cartão diz o que fazer, com um botão para abrir a página certa.</p>
          </header>
          <Instalacao nome={nome} />
        </div>
      </Casca>
    )
  }

  if (pronto) {
    return (
      <Casca plano={estadoPlano} marca={dados.marca} visual={visual} setVisual={setVisual} usuario={usuario} abrirTutorial={() => setTutorial(true)} sair={conta ? sair : undefined}>
        <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-5">
          <CheckCircle2 className="mx-auto size-14 text-primary" />
          <h1 className="text-4xl font-bold tracking-tight">Deixa com a gente{nome ? `, ${nome}` : ""}.</h1>
          <p className="text-muted-foreground">Suas escolhas foram enviadas. Pode fechar esta aba e voltar para o Claude: ele vai instalar {selecao.size} itens, um por vez, e pedir o seu OK em cada passo.</p>
          <ol className="mx-auto max-w-sm space-y-2 text-left text-sm">
            {["O Claude mostra o plano e começa pelos programas que faltam.", "Quando um item pedir login ou chave, ele explica onde clicar.", "No fim, ele aplica o seu tema, abre o painel Hoje e escreve o seu CLAUDE.md."].map((t, i) => (
              <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 text-primary text-xs font-medium">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </div>
      </Casca>
    )
  }

  // A tela que aparece: -1 é o Começo; depois as abas de perguntas e o resto, como em `etapa`.
  const tela = comeco ? -1 : etapa
  const emPerguntas = tela >= 0 && tela < nEtapas
  const emDesc = tela === IDX_DESC
  const chaveTela = comeco ? "comeco" : emPerguntas ? "perguntas" : String(etapa)
  const temResumo = tela >= IDX_REC && rec && totais

  return (
    <Casca plano={estadoPlano} marca={dados.marca} progresso={((fase + 1) / titulos.length) * 100} visual={visual} setVisual={setVisual} usuario={usuario} abrirTutorial={() => setTutorial(true)} sair={conta ? sair : undefined}>
      <div className={cn("mx-auto grid gap-8 px-4 py-8 lg:px-8", emDesc ? "max-w-[1600px] py-5" : "max-w-7xl lg:grid-cols-[220px_1fr]")}>
        <nav aria-label="Etapas" className={cn("hidden", !emDesc && "lg:block")}>
          <div className="sticky top-24">
            <ol className="space-y-1">
              {titulos.map((t, i) => {
                const feita = i < fase
                const atual = i === fase
                return (
                  <li key={t}>
                    <button
                      type="button"
                      disabled={!feita}
                      onClick={() => feita && irParaFase(i)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                        atual && "bg-muted font-medium",
                        feita && "hover:bg-muted/60 cursor-pointer",
                        !atual && !feita && "text-muted-foreground",
                      )}
                    >
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs", atual && "border-primary text-primary", feita && "border-primary bg-primary text-primary-foreground")}>
                        {feita ? <Check className="size-3.5" /> : i + 1}
                      </span>
                      {t}
                    </button>
                  </li>
                )
              })}
            </ol>
            <Separator className="my-6" />
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={recomecar}><RotateCcw /> Recomeçar</Button>
          </div>
        </nav>

        <motion.main key={chaveTela} className="min-w-0" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: "easeOut" }}>
          <AbasPrimitivas.Root value={String(etapa)} onValueChange={(v) => irPara(Number(v))} activationMode="manual">
          {emPerguntas && (
            <div className="sticky top-16 z-20 -mx-4 mb-6 border-b bg-background/85 px-4 backdrop-blur lg:mx-0 lg:px-0">
              <div className="flex items-end justify-between gap-4">
                <AbasPrimitivas.List aria-label="Etapas das perguntas" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
                  {etapas.map((e, i) => {
                    const feitas = e.perguntas.filter(respondida).length
                    const completa = feitas === e.perguntas.length
                    const comErro = e.perguntas.some((q) => erros[q.id])
                    const Icone = ICONE_ETAPA[e.icone ?? ""] ?? Bot
                    return (
                      <AbasPrimitivas.Trigger key={i} value={String(i)}
                        className="group flex shrink-0 items-center gap-2 rounded-t-lg border-b-2 border-transparent px-3 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 data-[state=active]:border-primary data-[state=active]:font-medium data-[state=active]:text-foreground">
                        <Icone className="size-4 group-data-[state=active]:text-primary" />
                        {e.titulo}
                        <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] tabular-nums",
                          comErro ? "bg-destructive/15 text-destructive" : completa ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                          {completa && !comErro ? <Check className="size-3" /> : `${feitas}/${e.perguntas.length}`}
                        </span>
                      </AbasPrimitivas.Trigger>
                    )
                  })}
                </AbasPrimitivas.List>
                <button type="button" onClick={() => setComeco(true)} className="mb-2 hidden shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground md:flex">
                  <Clock className="size-3.5" /> <span>{nomeDuracao}</span> · <span>trocar</span>
                </button>
              </div>
            </div>
          )}

          <header className={cn("flex items-start gap-4", emDesc ? "mb-4" : "mb-8")}>
            <span className="hidden sm:grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30">
              <IconeEtapa className="size-7" />
            </span>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Etapa {fase + 1} de {titulos.length}</p>
              <h1 className="text-3xl font-semibold tracking-tight">
                {comeco ? "Antes de começar" : tela === IDX_REC ? `Sua recomendação${nome ? `, ${nome}` : ""}` : tela === IDX_REV ? "Revise antes de instalar" : emDesc ? "Personalização" : tela === IDX_SKILLS ? "Suas skills" : tela === IDX_AP ? "Aparência" : etapas[etapa].titulo}
              </h1>
              <p className="text-muted-foreground max-w-2xl">
                {comeco ? "Escolha quanto tempo quer gastar e, se já tiver, cole as chaves dos serviços que você usa. Dá para mudar tudo depois." : emPerguntas ? "Responda do seu jeito: dá para mudar tudo no final. As respostas ficam salvas neste navegador." : SUBTITULOS[etapa]}
              </p>
              {emPerguntas && etapas[etapa].dica && (
                <p className="text-sm text-primary">Por que perguntamos: {etapas[etapa].dica}</p>
              )}
            </div>
          </header>

          {comeco && <Comeco perguntas={dados.perguntas} itens={dados.catalogo.itens} duracao={duracao} setDuracao={trocarDuracao} sistema={dados.ambiente.sistema || "win"} />}

          {emPerguntas && (
            <AbasPrimitivas.Content value={String(etapa)} className="outline-none">
              <motion.div key={etapa} className="space-y-10 max-w-4xl" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
                {etapas[etapa].perguntas.map((q) => (
                  <Pergunta key={q.id} q={q} respostas={respostas} mudar={mudar} erro={erros[q.id]} />
                ))}
              </motion.div>
            </AbasPrimitivas.Content>
          )}
          </AbasPrimitivas.Root>

          {tela === IDX_AP && <Aparencia temas={dados.temas} icones={dados.icones} ap={ap} setAp={setAp} visual={visual} setVisual={setVisual} respostas={respostas} />}

          {emDesc && rec && totais && (
            <Personalizacao itens={todosAvaliados} selecao={selecao} alternar={alternar} escolhas={escolhas} setEscolhas={setEscolhas}
              detalhes={setAberto} teto={rec.teto} tokens={totais.totais.tokens_fixos} mensal={totais.totais.mensal_brl} orcamento={orcamento}
              voltar={() => irPara(IDX_REC)} revisar={() => irPara(IDX_SKILLS)} />
          )}

          {tela === IDX_SKILLS && skills && (
            <Skills lista={dados.skills} escolhidas={skills} setEscolhidas={setSkills} respostas={respostas} />
          )}

          {temResumo && !emDesc && tela !== IDX_SKILLS && (
            <div className="grid gap-8 xl:grid-cols-[1fr_300px]">
              <div className="min-w-0">
                {tela === IDX_REC ? (
                  <div className="space-y-8">
                    <PerfilResumo respostas={respostas} perguntas={dados.perguntas} perfil={rec.perfil} />
                    <GanhosPorCategoria itens={itensSelecionados} todasCategorias={categorias} />
                    <Recomendacao grupos={rec.grupos} selecao={selecao} alternar={alternar} detalhes={setAberto} />
                  </div>
                ) : (
                  <Revisao itens={itensSelecionados} />
                )}
              </div>
              <aside className="xl:sticky xl:top-24 h-fit">
                <Resumo
                  qtd={selecao.size}
                  mensal={totais.totais.mensal_brl}
                  orcamento={orcamento}
                  tokens={totais.totais.tokens_fixos}
                  teto={rec.teto}
                  requisitos={totais.requisitos.map((id) => porId[id]?.nome ?? id)}
                  acao={
                    etapa === IDX_REC
                      ? { rotulo: "Personalizar", onClick: () => irPara(IDX_DESC), desativado: false }
                      : { rotulo: enviando ? "Enviando…" : "Confirmar e instalar", onClick: confirmar, desativado: enviando }
                  }
                />
              </aside>
            </div>
          )}

          {!emDesc && <Separator className="my-10" />}
          <div className={cn("flex items-center justify-between gap-4 pb-10", emDesc && "hidden")}>
            <Button variant="outline" onClick={voltar} disabled={comeco}><ArrowLeft /> Voltar</Button>
            {tela < IDX_REV && (
              <Button onClick={avancar}>
                {comeco ? "Começar as perguntas" : tela === IDX_AP ? "Ver minha recomendação" : tela === IDX_REC ? "Personalizar" : tela === IDX_SKILLS ? "Revisar" : "Continuar"} <ArrowRight />
              </Button>
            )}
            {tela === IDX_REV && (
              <Button onClick={confirmar} disabled={enviando}>{enviando ? <Loader2 className="animate-spin" /> : <Check />} Confirmar e instalar</Button>
            )}
          </div>
        </motion.main>
      </div>

      <Tutorial aberto={tutorial} setAberto={setTutorial} />
      <ItemDetalhes
        a={aberto}
        aberto={!!aberto}
        fechar={() => setAberto(null)}
        marcado={aberto ? selecao.has(aberto.item.id) : false}
        alternar={() => aberto && alternarDetalhe(aberto.item.id)}
        porId={porId}
        sistema={dados.ambiente.sistema || "win"}
      />
    </Casca>
  )
}

type Usuario = { nome: string; avatar?: string }
function Casca({ plano, marca, progresso, visual, setVisual, usuario, abrirTutorial, sair, children }: { plano: EstadoPlano; marca: Marca; progresso?: number; visual: Visual; setVisual: (v: Visual) => void; usuario?: Usuario; abrirTutorial?: () => void; sair?: () => void; children: React.ReactNode }) {
  const escuro = visual.modo === "escuro"
  return (
    <PlanoContexto.Provider value={plano}>
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <LogoSpark className="size-9" />
            <div className="leading-tight">
              <div className="font-medium">{marca.nome}</div>
              <div className="text-xs text-muted-foreground">{marca.subtitulo}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {progresso != null && <Progress value={progresso} className="hidden h-1.5 w-40 sm:block" aria-label="Progresso" />}
            <SeloPlano />
            <SeletorIdioma />
            {abrirTutorial && <Button variant="ghost" size="icon" aria-label="Abrir o tutorial" title="Tutorial" onClick={abrirTutorial}><CircleHelp /></Button>}
            <Button variant="ghost" size="icon" aria-label={escuro ? "Mudar para o modo claro" : "Mudar para o modo escuro"} onClick={() => setVisual({ ...visual, modo: escuro ? "claro" : "escuro" })}>
              {escuro ? <Sun /> : <Moon />}
            </Button>
            {usuario && (usuario.avatar || usuario.nome) && <span className="flex items-center gap-2 border-l pl-4 text-sm"><Avatar id={usuario.avatar} nome={usuario.nome} /><span className="hidden md:inline">{usuario.nome}</span></span>}
            {sair && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={sair}>Sair</Button>}
          </div>
        </div>
      </header>
      {children}
      <Suporte />
      {marca.rodape && <footer className="border-t py-6 text-center text-xs text-muted-foreground">{marca.rodape}</footer>}
    </div>
    </PlanoContexto.Provider>
  )
}
