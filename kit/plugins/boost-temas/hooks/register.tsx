import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { ICONES } from './icones'
import { PALETAS, type Paleta } from './paletas'
import { AURORA, ESTRELAS, FAISCAS, OCEANO, SYNTHWAVE } from './cenas'

const CENAS: Record<string, { svg: string; alt: string }> = {
  synthwave: { svg: SYNTHWAVE, alt: 'Pôr do sol neon com uma grade andando devagar' },
  oceano: { svg: OCEANO, alt: 'Ondas lentas no pé da tela' },
  aurora: { svg: AURORA, alt: 'Luzes do norte ondulando devagar' },
  estrelas: { svg: ESTRELAS, alt: 'Céu com estrelas piscando devagar' },
  faiscas: { svg: FAISCAS, alt: 'Faíscas âmbar subindo devagar' },
}

type Fundo = 'tema' | 'cor' | 'degrade' | 'foto' | 'nenhum'
type Opcoes = { tema: string; icone: string; cenario: boolean; fundo: Fundo; cor: string; degrade: string[]; foto: string; estilo: string }

const HEX = /^#[0-9a-fA-F]{6}$/
// O fundo com foto é um mosaico em SVG feito pelo assistente do Spark (só retângulos coloridos). Aceita só esse
// formato, com estes atributos e nesta ordem: qualquer outro (onload, href, style...) é recusado.
const NUM = String.raw`\d{1,5}(?:\.\d{1,20})?`
const SVG_TOPO = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]{1,40}"(?: preserveAspectRatio="[A-Za-z ]{1,30}")?>/
const SVG_RET = new RegExp(String.raw`\s*<rect x="${NUM}" y="${NUM}" width="${NUM}" height="${NUM}" fill="#[0-9a-fA-F]{6}"\/>`, 'y')
function mosaicoValido(svg: string): boolean {
  if (svg.length > 131_000) return false
  const topo = SVG_TOPO.exec(svg)
  if (!topo) return false
  let i = topo[0].length, n = 0
  for (;;) { SVG_RET.lastIndex = i; if (!SVG_RET.exec(svg)) break; i = SVG_RET.lastIndex; n++ }
  return n > 0 && /^\s*<\/svg>\s*$/.test(svg.slice(i))
}
let fotoSvg: string | null = null

function lerOpcoes(o: Record<string, unknown>): Opcoes {
  const fundo = (['tema', 'cor', 'degrade', 'foto', 'nenhum'] as const).find(f => f === o.fundo) ?? 'tema'
  const degrade = String(o.degrade ?? '').split(',').map(s => s.trim()).filter(c => HEX.test(c)).slice(0, 4)
  return {
    tema: String(o.tema ?? 'ambar'), icone: String(o.icone ?? 'original'), cenario: o.cenario !== false, fundo,
    cor: HEX.test(String(o.cor ?? '')) ? String(o.cor) : '#141210', degrade, foto: String(o.foto ?? ''), estilo: String(o.estilo ?? 'padrao'),
  }
}

// Estilo das mensagens (só no app do desktop): bolhas arredondadas ou cartões com borda.
function estiloDas(estilo: string): ThemeSetArgs['style'] | undefined {
  if (estilo === 'bolhas') return {
    UserMessage: { radius: 20, backgroundColor: 'bg-user-message' },
    AssistantMessage: { radius: 20, backgroundColor: 'surface-1' },
  }
  if (estilo === 'cartoes') return {
    UserMessage: { radius: 10, backgroundColor: 'surface-2', borderColor: 'border-accent' },
    AssistantMessage: { radius: 10, backgroundColor: 'surface-1', borderColor: 'border' },
  }
  return undefined
}

function montar(p: Paleta, o: Opcoes, comExtras: boolean): ThemeSetArgs {
  const definicao: Parameters<typeof makeColors>[0] = { label: `Spark: ${p.nome}`, roles: p.roles, dark: { gray: { anchors: p.dark as never } } }
  if (p.light) definicao.light = { gray: { anchors: p.light as never } }
  else (definicao as { only?: 'dark' }).only = 'dark'
  const { theme } = makeColors(definicao)
  const look: ThemeSetArgs = { colors: theme }
  if (!comExtras) return look
  if (o.fundo === 'tema' && o.cenario && p.cena) look.backdrop = { scene: p.cena, glass: { blur: 18, opacity: 0.7 } }
  else if (o.fundo === 'cor') look.backdrop = { color: o.cor as `#${string}` }
  else if (o.fundo === 'degrade' && o.degrade.length >= 2) look.backdrop = { gradient: { stops: o.degrade as `#${string}`[] } } as ThemeSetArgs['backdrop']
  else if (o.fundo === 'foto' && fotoSvg) look.backdrop = { scene: 'foto', glass: { blur: 22, opacity: 0.72 } }
  const estilo = estiloDas(o.estilo)
  if (estilo) look.style = estilo
  return look
}

function porId(id: string): Paleta {
  return PALETAS.find(p => p.id === id) ?? (PALETAS[0] as Paleta)
}

// Lê o mosaico da foto, se a pessoa escolheu um: só aceita o formato que o assistente gera.
async function carregarFoto($: EngineInterface, o: Opcoes) {
  fotoSvg = null
  if (o.fundo !== 'foto' || !o.foto.toLowerCase().endsWith('.svg')) return
  try {
    const texto = String(await $.fs.read(o.foto))
    if (mosaicoValido(texto)) fotoSvg = texto
    else $.ui.log('boost-temas: o fundo com foto não está no formato do Spark; usando o fundo do tema')
  } catch {
    $.ui.log(`boost-temas: não achei o fundo com foto em ${o.foto}`)
  }
}

async function aplicar($: EngineInterface, id: string, o: Opcoes) {
  const p = porId(id)
  try {
    return await $.theme.set(montar(p, o, true))
  } catch (erro) {
    // Uma versão do app que não aceite algo do look (cenário, estilo): tenta só com as cores.
    $.ui.log(`boost-temas: ${String(erro)}`)
    return await $.theme.set(montar(p, o, false))
  }
}

// ---------- ícone do app (só no Windows) ----------
// Quem troca é icones/icone.ps1: ele marca as janelas do Claude com o ícone e cuida do atalho na Área de Trabalho.

/** A pasta do ícone (~/.spark/icone), ou null fora do Windows. */
async function pastaDoIcone($: EngineInterface): Promise<string | null> {
  const casa = await $.env.get('USERPROFILE')
  if (!casa || (await $.env.get('OS')) !== 'Windows_NT') return null
  return `${(await $.env.get('SPARK_HOME')) || `${casa}\\.spark`}\\icone`
}

/** O que está aplicado agora: o id, "meu" (um .ico da pessoa) ou "original". */
async function iconeAplicado($: EngineInterface, pasta: string): Promise<string> {
  try {
    return String(await $.fs.read(`${pasta}\\escolha.txt`)).split(/\r?\n/)[0]?.trim() || 'original'
  } catch {
    return 'original'
  }
}

// O /icone já trocou: ao gravar a opção, o gancho do config.set não troca de novo.
let jaTrocado: string | null = null

/** Troca o ícone. Devolve o que deu errado, ou null. */
async function trocarIcone($: EngineInterface, pedido: string): Promise<string | null> {
  if (!(await pastaDoIcone($))) return 'A troca do ícone só funciona no Windows.'
  try {
    const r = await $.process.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', `${$.plugin.root}\\icones\\icone.ps1`, pedido], { timeoutMs: 60_000 })
    const resposta = JSON.parse(r.stdout.trim().split('\n').pop() ?? '{}') as { ok?: boolean; erro?: string }
    return resposta.ok ? null : resposta.erro ?? 'Não consegui trocar o ícone.'
  } catch (erro) {
    $.ui.log(`boost-temas: ${String(erro)}`)
    return 'Não consegui trocar o ícone.'
  }
}

/** No começo de uma conversa: garante que as janelas do Claude continuem com o ícone escolhido. */
async function manterIcone($: EngineInterface, escolhido: string) {
  const pasta = escolhido === 'original' ? null : await pastaDoIcone($)
  if (!pasta) return
  const atual = await iconeAplicado($, pasta)
  if (escolhido !== 'meu' && atual !== escolhido) {
    const erro = await trocarIcone($, escolhido)
    if (erro) $.ui.log(`boost-temas: ${erro}`)
  } else if (atual !== 'original') {
    await $.process.run([`${pasta}\\Claude.exe`, '--vigiar']).catch(erro => $.ui.log(`boost-temas: ${String(erro)}`))
  }
}

export const register: Register = (on, options) => {
  const o = lerOpcoes(options as Record<string, unknown>)

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'tema', description: 'Troca o tema do Spark (ex.: /tema aurora). Sem nome, lista os temas.' })
    await $.command.register({ name: 'icone', description: 'Troca o ícone do app do Claude no Windows (ex.: /icone synthwave). Sem nome, lista os ícones.' })
    void manterIcone($, o.icone)
    if (o.tema !== 'nenhum') {
      await carregarFoto($, o)
      await aplicar($, o.tema, o)
    }
    return next(e)
  })

  on('command.run', { command: 'tema' }, async ($, e) => {
    const pedido = e.args.trim().toLowerCase()
    const lista = PALETAS.map(p => `- **${p.id}**: ${p.nome}. ${p.descricao}${p.cena ? ' (fundo animado)' : ''}`).join('\n')
    if (pedido === 'nenhum') {
      await $.config.set({ key: 'boost-temas.tema', value: 'nenhum' })
      return { text: 'O visual padrão do Claude volta na próxima conversa.' }
    }
    if (!pedido) return { text: `Temas disponíveis (use /tema <nome>):\n${lista}\n\nFundo, cores e estilo das mensagens: /config → boost-temas.` }
    const p = PALETAS.find(x => x.id === pedido || x.nome.toLowerCase() === pedido)
    if (!p) return { text: `Não conheço o tema "${pedido}". Temas:\n${lista}` }
    // Grava na configuração do plugin: vale para as próximas sessões também.
    const gravado = await $.config.set({ key: 'boost-temas.tema', value: p.id })
    const r = await aplicar($, p.id, o)
    const aviso = 'deny' in gravado ? ' (só nesta sessão: não consegui salvar a escolha)' : ''
    return { text: r.isDrawn ? `Tema **${p.nome}** aplicado${aviso}.` : `Tema ${p.nome} escolhido${aviso}. Ele aparece no app do Claude (o terminal não desenha temas).` }
  })

  on('command.run', { command: 'icone' }, async ($, e) => {
    const pedido = e.args.trim().replace(/^"(.*)"$/, '$1')
    const lista = ICONES.map(([id, nome]) => `- **${id}**: ${nome}`).join('\n')
    const pasta = await pastaDoIcone($)
    if (!pasta) return { text: 'A troca do ícone só funciona no Windows.' }
    if (!pedido) return { text: `Ícones do Claude (use /icone <nome>):\n${lista}\n\nAgora: **${await iconeAplicado($, pasta)}**. /icone original volta ao de fábrica, e /icone com o caminho de um arquivo .ico usa um ícone seu.` }
    const meu = /\.ico$/i.test(pedido)
    const id = meu ? 'meu' : pedido.toLowerCase() === 'original' ? 'original' : ICONES.find(([i, n]) => i === pedido.toLowerCase() || n.toLowerCase() === pedido.toLowerCase())?.[0]
    if (!id) return { text: `Não conheço o ícone "${pedido}". Ícones:\n${lista}` }
    const erro = await trocarIcone($, meu ? pedido : id)
    if (erro) return { text: erro }
    jaTrocado = id
    const gravado = await $.config.set({ key: 'boost-temas.icone', value: id }).finally(() => { jaTrocado = null })
    const aviso = 'deny' in gravado && gravado.deny ? ' Não consegui salvar a escolha: ela pode voltar atrás na próxima conversa.' : ''
    if (id === 'original') return { text: `O Claude voltou ao ícone original.${aviso}` }
    return { text: `Ícone trocado na barra de tarefas, e há um atalho "Claude" com ele na Área de Trabalho.${aviso}\n\nO Claude antigo continua fixado na barra? Clique com o botão direito nele e escolha Desafixar; depois faça o mesmo no novo e escolha Fixar.` }
  })

  // A escolha feita no /config ou no painel Hoje: troca antes de gravar, e se der errado a opção não muda.
  on('config.set', { key: 'boost-temas.icone' }, async ($, e, next) => {
    const id = String(e.value)
    if (id === jaTrocado) return next(e)
    if (id === 'meu') {
      const pasta = await pastaDoIcone($)
      if (!pasta || (await iconeAplicado($, pasta)) !== 'meu') return { deny: 'Para usar um ícone seu: /icone e o caminho do arquivo .ico.' }
      return next(e)
    }
    const erro = await trocarIcone($, id)
    return erro ? { deny: erro } : next(e)
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'Não consegui trocar o ícone.' }))

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const cena = (e.props as { scene?: string }).scene
    const { Svg } = $.ui.resolve(e)
    if (cena === 'foto' && fotoSvg) return <Svg source={fotoSvg} alt="Fundo com a foto escolhida, em mosaico" />
    const c = cena ? CENAS[cena] : undefined
    if (!c) return next(e)
    return <Svg source={c.svg} alt={c.alt} />
  })
}
