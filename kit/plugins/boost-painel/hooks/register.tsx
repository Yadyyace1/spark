import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, SessionContextUsage, SessionRateLimit } from 'claude-code'

import { abrir, deOpcoes, editar, editor, iniciarAjustes, lerAjustes, lerEdicao, lerInicio, mudarInicio, PAINEL, PARTES } from './ajustes'
import { ICONES } from './icones'
import type { Aba, Agente, Arquivo, Caixa, Contagem, Lembrete, Projeto, TarefaSpark, Uso } from '../types'

// O painel "Hoje" do Spark: na página de criar (a faixa acima da caixa de mensagem, enquanto a conversa
// está vazia) e, completo, ao lado do chat (/painel).
const uso = atom({ plugin: 'boost-painel', key: 'uso' } as const, { contexto: null, cincoHoras: null, semana: null, reset5h: null } as Uso, { shape: 'uso-1' })
const lembretes = atom({ plugin: 'boost-painel', key: 'lembretes' } as const, [] as Lembrete[], { shape: 'lembretes-1' })
const projetos = atom({ plugin: 'boost-painel', key: 'projetos' } as const, [] as Projeto[], { shape: 'projetos-1' })
const caixa = atom({ plugin: 'boost-painel', key: 'caixa' } as const, { pasta: '', arquivos: [] } as Caixa, { shape: 'caixa-1' })
const contagem = atom({ plugin: 'boost-painel', key: 'contagem' } as const, { dia: '', conversas: 0 } as Contagem, { shape: 'contagem-1' })
const aba = atom({ plugin: 'boost-painel', key: 'aba' } as const, 'hoje' as Aba, { shape: 'aba-1' })
const SEM_AGENTE: Agente = { ativo: false, memoria: 'falta', preenchidas: 0, partes: 0, faltam: [], arquivo: '', tarefas: [] }
const agente = atom({ plugin: 'boost-painel', key: 'agente' } as const, SEM_AGENTE, { shape: 'agente-1' })
// Mudar uma opção recarrega o plugin e repete o session.start: sem isto, cada ajuste contaria uma conversa nova.
const iniciado = atom({ plugin: 'boost-painel', key: 'iniciado' } as const, false, { shape: 'iniciado-1' })
const ABAS: [Aba, string][] = [['hoje', 'Hoje'], ['comandos', 'Comandos'], ['arquivos', 'Arquivos'], ['visual', 'Visual']]

const TEMAS: [string, string][] = [['ambar', 'Âmbar'], ['synthwave', 'Synthwave'], ['floresta', 'Floresta'], ['oceano', 'Oceano'], ['caderno', 'Caderno'], ['grafite', 'Grafite'], ['royal', 'Royal']]

const DICAS = [
  'Assunto novo? Use /clear: o Claude começa leve e gasta menos do seu limite.',
  'Conversa longa? /compact resume o que importa e libera espaço.',
  'Para buscas grandes, peça para usar um subagente: o resultado volta resumido.',
  'Cole o caminho do arquivo com @ em vez de colar o texto inteiro.',
  'Tarefas simples (renomear, formatar) saem mais baratas num modelo menor: /model.',
  'Antes de uma mudança grande, peça um plano primeiro e aprove só depois.',
  'Guarde preferências no seu CLAUDE.md: o Claude lê toda sessão e você não precisa repetir.',
  'Faça um backup das suas configurações de vez em quando: é um clique aqui no painel.',
]

// Guia de comandos: [comando, o que faz]. Um clique escreve o comando na caixa de mensagem.
const GUIA: [string, [string, string][]][] = [
  ['Conversa', [['/clear', 'começa do zero (assunto novo)'], ['/compact', 'resume uma conversa longa'], ['/resume', 'volta numa conversa anterior'], ['/model', 'troca o modelo']]],
  ['Ajustes', [['/config', 'configurações e opções dos plugins'], ['/mcp', 'conectores ligados'], ['/memory', 'edita o seu CLAUDE.md']]],
  ['Spark', [['/painel', 'abre este painel'], ['/painel ajustes', 'mostra, esconde e edita as partes do painel'], ['/tema', 'troca o visual (aurora, noite, spark...)'], ['/icone', 'troca o ícone do Claude (Windows)'], ['/lembrete', 'anota um lembrete'], ['/bom-dia', 'o resumo do seu dia'], ['/tarefas', 'a lista de tarefas do Spark'], ['/backup', 'guarda as suas configurações'], ['/restaurar', 'traz um backup de volta'], ['/onboarding', 'refaz o assistente do Spark']]],
]

function saudacao(hora: number) {
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
}

function deUso(context: SessionContextUsage, limites: SessionRateLimit[]): Uso {
  const cinco = limites.find(l => l.kind === 'five_hour')
  const semana = limites.find(l => l.kind === 'seven_day')
  return { contexto: context.percent ?? null, cincoHoras: cinco ? cinco.percentUsed : null, semana: semana ? semana.percentUsed : null, reset5h: cinco?.resetsAt ?? null }
}

function nomeDaPasta(caminho: string) {
  const partes = caminho.split(/[\\/]/).filter(Boolean)
  return partes[partes.length - 1] ?? caminho
}

function haQuanto(ms: number, agora: number) {
  const min = Math.round((agora - ms) / 60000)
  if (min < 60) return min <= 1 ? 'agora' : `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ontem' : `há ${d} dias`
}

function tamanho(bytes: number) {
  return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`
}

async function pastaDaCaixa($: EngineInterface) {
  const casa = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME')) || ''
  return `${casa}${casa.includes('\\') ? '\\' : '/'}Spark${casa.includes('\\') ? '\\' : '/'}Caixa de entrada`
}

async function lerCaixa($: EngineInterface) {
  const pasta = await pastaDaCaixa($)
  const sep = pasta.includes('\\') ? '\\' : '/'
  if (!(await $.fs.exists(pasta))) {
    await $.fs.write(`${pasta}${sep}LEIA-ME.txt`, 'Jogue aqui arquivos (PDF, planilhas, imagens, textos) e clique em "Analisar os arquivos" no painel Hoje do Claude.\n')
  }
  const itens = await $.fs.list(pasta)
  const arquivos: Arquivo[] = itens
    .filter(i => i.kind === 'file' && i.name !== 'LEIA-ME.txt')
    .map(i => ({ nome: i.name, tamanho: i.size ?? 0, quando: i.mtimeMs ?? 0 }))
    .sort((a, b) => b.quando - a.quando)
  await update($, caixa, () => ({ pasta, arquivos }))
}

// ---------- Spark Agente: ~/.spark/tarefas.json e ~/.spark/negocio.md (os mesmos arquivos do spark.mjs) ----------
async function pastaDoSpark($: EngineInterface) {
  const propria = await $.env.get('SPARK_HOME')
  if (propria) return propria
  const casa = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME')) || ''
  return `${casa}${casa.includes('\\') ? '\\' : '/'}.spark`
}

const ehTarefa = (t: unknown): t is TarefaSpark => typeof t === 'object' && t !== null && typeof (t as TarefaSpark).id === 'number' && typeof (t as TarefaSpark).texto === 'string'

// As partes da memória (títulos "## ") que ainda estão vazias. As anotações não contam.
function partesDaMemoria(texto: string) {
  const partes = texto.replace(/\r\n/g, '\n').split(/^## +/m).slice(1).map(p => {
    const [titulo = '', ...resto] = p.split('\n')
    return { titulo: titulo.replace(/\s*\(.*\)\s*$/, '').trim(), cheia: resto.join('\n').replace(/<!--[\s\S]*?-->/g, '').trim().length > 0 }
  }).filter(p => p.titulo && !/^anota/i.test(p.titulo))
  return { partes: partes.length, faltam: partes.filter(p => !p.cheia).map(p => p.titulo.toLowerCase()) }
}

async function lerAgente($: EngineInterface) {
  const pasta = await pastaDoSpark($)
  const sep = pasta.includes('\\') ? '\\' : '/'
  const arquivo = `${pasta}${sep}negocio.md`
  const memoria = await $.fs.read(arquivo).catch(() => null)
  const bruto = await $.fs.read(`${pasta}${sep}tarefas.json`).catch(() => null)
  let tarefas: TarefaSpark[] = []
  try { tarefas = (JSON.parse(bruto ?? '{}').tarefas ?? []).filter(ehTarefa) } catch { /* arquivo pela metade: fica vazio até a próxima leitura */ }
  const { partes, faltam } = partesDaMemoria(memoria ?? '')
  await update($, agente, () => ({
    ativo: memoria !== null || bruto !== null,
    memoria: memoria === null ? 'falta' as const : faltam.length ? 'curta' as const : 'completa' as const,
    preenchidas: partes - faltam.length, partes, faltam, arquivo,
    tarefas: tarefas.filter(t => !t.feita),
  }))
}

// Marca como feita no próprio arquivo, lendo de novo antes: o Spark pode ter mexido nele durante a conversa.
async function concluirTarefa($: EngineInterface, id: number) {
  const pasta = await pastaDoSpark($)
  const arquivo = `${pasta}${pasta.includes('\\') ? '\\' : '/'}tarefas.json`
  try {
    const dados = JSON.parse(await $.fs.read(arquivo)) as { tarefas?: unknown[] }
    const t = (dados.tarefas ?? []).filter(ehTarefa).find(x => x.id === id)
    if (t && !t.feita) {
      t.feita = new Date(await $.clock.now()).toISOString().slice(0, 10)
      await $.fs.write(arquivo, JSON.stringify(dados, null, 2))
    }
  } catch {
    $.ui.toast('Não consegui marcar a tarefa agora. Tente de novo.')
  }
  await lerAgente($)
}

async function lembrarProjeto($: EngineInterface, caminho: string, agora: number) {
  const salvos = ((await $.store.get('projetos')) as Projeto[] | undefined) ?? []
  const outro = salvos.filter(p => p.caminho !== caminho)
  const antes = salvos.find(p => p.caminho === caminho)
  const lista = [{ caminho, nome: nomeDaPasta(caminho), ultimo: agora, vezes: (antes?.vezes ?? 0) + 1 }, ...outro].slice(0, 12)
  await $.store.set('projetos', lista)
  await update($, projetos, () => lista)
}

async function contarConversa($: EngineInterface, agora: number) {
  const dia = new Date(agora).toISOString().slice(0, 10)
  const salvo = (await $.store.get('contagem')) as Contagem | undefined
  const nova = { dia, conversas: salvo?.dia === dia ? salvo.conversas + 1 : 1 }
  await $.store.set('contagem', nova)
  await update($, contagem, () => nova)
}

async function carregarLembretes($: EngineInterface) {
  const salvos = (await $.store.get('lembretes')) as Lembrete[] | undefined
  if (Array.isArray(salvos)) await update($, lembretes, () => salvos)
}

async function salvarLembretes($: EngineInterface, mudar: (l: Lembrete[]) => Lembrete[]) {
  await update($, lembretes, mudar)
  await $.store.set('lembretes', await read($, lembretes))
}

async function enviar($: EngineInterface, texto: string) {
  if (texto.trim()) await $.prompt.submit({ text: texto.trim() })
}

async function preencher($: EngineInterface, texto: string) {
  await $.prompt.fill({ text: texto })
}

async function trocarTema($: EngineInterface, id: string) {
  const r = await $.config.set({ key: 'boost-temas.tema', value: id })
  $.ui.toast('deny' in r ? 'Instale o boost-temas para trocar o tema por aqui.' : `Tema ${id} escolhido.`)
}

async function trocarIcone($: EngineInterface, id: string, nome: string) {
  // O boost-temas ouve esta opção, troca o ícone de verdade e recusa com o motivo se não der.
  const r = await $.config.set({ key: 'boost-temas.icone', value: id }).catch(() => ({ deny: 'Instale o boost-temas para trocar o ícone por aqui.' }))
  $.ui.toast('deny' in r && r.deny ? r.deny : id === 'original' ? 'O Claude voltou ao ícone original.' : `Ícone ${nome} na barra de tarefas.`)
}

export const register: Register = (on, options) => {
  const gravados = deOpcoes(options as Record<string, unknown>)

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'painel', description: 'Abre o painel Hoje do Spark (/painel ajustes abre a engrenagem)' })
    await $.command.register({ name: 'guia', description: 'Abre o guia de comandos do Spark na barra lateral' })
    await $.command.register({ name: 'lembrete', description: 'Anota um lembrete no painel Hoje (ex.: /lembrete ligar para o Renan)' })
    const primeira = !(await read($, iniciado))
    await update($, iniciado, () => true)
    await iniciarAjustes($, gravados)
    const agora = await $.clock.now()
    await carregarLembretes($)
    if (primeira) {
      await lembrarProjeto($, e.cwd, agora)
      await contarConversa($, agora)
    }
    await lerCaixa($).catch(() => undefined)
    await lerAgente($).catch(() => undefined)
    const atual = await $.session.usage()
    await update($, uso, () => deUso(atual.context, atual.rateLimits))
    if (primeira && gravados.barra) void abrir($)
    return next(e)
  })

  // A conversa começou: a página de criar sai da frente.
  on('prompt.submit', async ($, e, next) => {
    await mudarInicio($, i => ({ ...i, mensagens: i.mensagens + 1 }))
    return next(e)
  })

  // Página de criar: o painel compacto acima da caixa de mensagem, só enquanto a conversa está vazia.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const ini = await lerInicio($)
    const aj = await lerAjustes($, gravados)
    if (!aj.topo || e.props.hasSurvey || e.props.isWorking || ini.mensagens > 0 || ini.oculto) return next(e)
    const ui = $.ui.resolve(e)
    const { Box, Text, Button, Input } = ui
    if ((await lerEdicao($)) === 'topo') return editor($, ui, gravados, aj, 'topo')
    const { nome, atalhos, skills } = aj
    const mostra = (id: string) => !aj.ocultos.includes(id)
    const agora = new Date(await $.clock.now())
    const u = await read($, uso)
    const medidas = [
      u.cincoHoras !== null ? `5 h: ${Math.round(u.cincoHoras)}%` : null,
      u.semana !== null ? `semana: ${Math.round(u.semana)}%` : null,
    ].filter(Boolean).join(' · ')
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={1} alignItems="center">
          <Box flexGrow={1} flexDirection="row" gap={1} flexWrap="wrap">
            {mostra('topo-saudacao') && <Text weight="semibold">✦ {saudacao(agora.getHours())}{nome ? `, ${nome}` : ''}!</Text>}
            {mostra('topo-saudacao') && medidas && <Text dimColor>uso {medidas}</Text>}
          </Box>
          <Button key="ini-engrenagem" label="Ajustes" onPress={() => void editar($, 'topo')}>⚙</Button>
        </Box>
        {mostra('topo-pedido') && <Input key="pedido-inicio" label="O que vamos criar hoje?" placeholder="Descreva e aperte Enter" submitLabel="criar" onSubmit={(v: string) => void enviar($, v)} />}
        {mostra('topo-atalhos') && atalhos.length > 0 && (
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            {atalhos.map((a, i) => <Button key={`ini-atalho-${i}`} label={a} onPress={() => void enviar($, a)} />)}
          </Box>
        )}
        {mostra('topo-skills') && skills.length > 0 && (
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            <Text dimColor>Skills:</Text>
            {skills.map(s => <Button key={`ini-skill-${s}`} label={`/${s}`} onPress={() => void preencher($, `/${s} `)} />)}
          </Box>
        )}
        {mostra('topo-botoes') && <Box flexDirection="row" gap={1} flexWrap="wrap">
          <Button key="ini-painel" label="Painel completo" onPress={() => void abrir($)} />
          <Button key="ini-guia" label="Guia de comandos" onPress={() => void update($, aba, () => 'comandos' as Aba).then(() => abrir($))} />
          <Button key="ini-esconder" label="Esconder por agora" onPress={() => void mudarInicio($, i => ({ ...i, oculto: true }))} />
        </Box>}
      </Box>
    )
  })

  on('session.measure', async ($, e, next) => {
    await update($, uso, () => deUso(e.context, e.rateLimits))
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    await lerCaixa($).catch(() => undefined)
    await lerAgente($).catch(() => undefined)
    return next(e)
  })

  on('command.run', { command: 'guia' }, async $ => {
    await editar($, 'nao')
    await update($, aba, () => 'comandos' as Aba)
    await abrir($)
    return { text: 'O guia de comandos está no painel Hoje, ao lado. Um clique num comando escreve ele na caixa de mensagem.' }
  })

  on('command.run', { command: 'painel' }, async ($, e) => {
    const ajustar = /^(ajustes?|editar|configurar)$/i.test(e.args.trim())
    await editar($, ajustar ? 'barra' : 'nao')
    await abrir($)
    return { text: ajustar ? 'Os ajustes estão abertos na barra da direita.' : 'Painel Hoje aberto.' }
  })

  on('command.run', { command: 'lembrete' }, async ($, e) => {
    const texto = e.args.trim()
    if (!texto) return { text: 'Escreva o lembrete depois do comando: /lembrete pagar a conta de luz' }
    const id = String(await $.clock.now())
    await salvarLembretes($, l => [...l, { id, texto, feito: false }].slice(-30))
    if ((await lerAjustes($, gravados)).barra) void abrir($)
    return { text: `Anotado: ${texto}. O /painel mostra a lista.` }
  })

  on('ui.render', { component: 'Pane', requestId: PAINEL }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button, Progress, Input, Link } = ui
    const Svg = e.surface !== 'terminal' && 'Svg' in ui ? ui.Svg : null // o terminal não desenha SVG
    const aj = await lerAjustes($, gravados)
    const { nome, skills } = aj
    const mostra = (id: string) => !aj.ocultos.includes(id)
    const editandoAqui = (await lerEdicao($)) === 'barra'
    const windows = (await $.env.get('OS')) === 'Windows_NT'
    const agoraMs = await $.clock.now()
    const agora = new Date(agoraMs)
    const u = await read($, uso)
    const lista = await read($, lembretes)
    const projs = await read($, projetos)
    const cx = await read($, caixa)
    const cont = await read($, contagem)
    const ag = await read($, agente)
    const diaHoje = agora.toISOString().slice(0, 10)
    const atual = await read($, aba)
    const pendentes = lista.filter(l => !l.feito)
    const dica = DICAS[Math.floor(agoraMs / 86_400_000) % DICAS.length]
    const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    const reset = u.reset5h ? new Date(u.reset5h).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null
    const urlPasta = cx.pasta ? `file:///${cx.pasta.replace(/\\/g, '/').replace(/^\/+/, '')}` : ''

    // Um cartão: borda arredondada, título e o conteúdo.
    const cartao = (chave: string, titulo: string, filhos: RenderChildren) => (
      <Box key={chave} flexDirection="column" gap={1} borderStyle="round" borderColor="subtle" paddingX={1} paddingY={1}>
        <Text weight="semibold">{titulo}</Text>
        {filhos}
      </Box>
    )
    // Um número grande com a legenda embaixo.
    const numero = (chave: string, valor: number, legenda: string) => (
      <Box key={chave} flexDirection="column" alignItems="center" flexGrow={1} borderStyle="round" borderColor="subtle" paddingY={1}>
        <Text size="title" weight="bold" color="claude">{String(valor)}</Text>
        <Text size="caption" dimColor>{legenda}</Text>
      </Box>
    )

    const hoje = (
      <Box flexDirection="column" gap={1}>
        {PARTES.barra.every(([id]) => id === 'barra-numeros' || !mostra(id)) && <Text dimColor>Tudo escondido por aqui. A engrenagem traz de volta.</Text>}
        {mostra('barra-pedido') && cartao('c-pedir', 'O que vamos criar?', <Input key="pedido" label="Pedido" placeholder="Escreva e aperte Enter" submitLabel="enviar" onSubmit={(v: string) => void enviar($, v)} />)}
        {mostra('barra-tarefas') && ag.ativo && cartao('c-agente', `Tarefas do Spark${ag.tarefas.length ? ` (${ag.tarefas.length})` : ''}`, (
          <Box flexDirection="column" gap={1}>
            {ag.tarefas.length === 0 && <Text dimColor>Nada na lista. Peça "anota: ..." que o Spark guarda aqui.</Text>}
            {ag.tarefas.slice(0, 6).map(t => (
              <Box key={`tarefa-${t.id}`} flexDirection="row" gap={1} alignItems="center">
                <Button key={`tarefa-feita-${t.id}`} plain onPress={() => void concluirTarefa($, t.id)}>○</Button>
                <Box flexGrow={1} flexDirection="column">
                  <Text>{t.texto}</Text>
                  {t.para && <Text size="caption" dimColor={t.para >= diaHoje} color={t.para < diaHoje ? 'warning' : undefined}>{t.para < diaHoje ? 'atrasada, era' : 'até'} {t.para.split('-').reverse().join('/')}</Text>}
                </Box>
                <Button key={`tarefa-fazer-${t.id}`} label="Fazer" variant="secondary" onPress={() => void enviar($, `Vamos fazer a tarefa ${t.id} da lista do Spark: ${t.texto}`)} />
              </Box>
            ))}
            {ag.tarefas.length > 6 && <Text size="caption" dimColor>e mais {String(ag.tarefas.length - 6)}</Text>}
            <Box flexDirection="row" gap={1} flexWrap="wrap">
              <Button key="pedir-atendimento" label="Atendimento" variant="secondary" onPress={() => void preencher($, 'Peça ao especialista de atendimento: ')} />
              <Button key="pedir-marketing" label="Marketing" variant="secondary" onPress={() => void preencher($, 'Peça ao especialista de marketing: ')} />
              <Button key="pedir-financeiro" label="Financeiro" variant="secondary" onPress={() => void preencher($, 'Peça ao especialista financeiro: ')} />
            </Box>
          </Box>
        ))}
        {mostra('barra-memoria') && ag.ativo && ag.memoria !== 'completa' && cartao('c-memoria', 'O que o Spark sabe do seu negócio', (
          <Box flexDirection="column" gap={1}>
            {ag.partes > 0 && <Progress label="Memória" value={ag.preenchidas / ag.partes} valueText={`${ag.preenchidas} de ${ag.partes}`} />}
            <Text size="caption" dimColor>{ag.memoria === 'falta' ? 'Ainda não há nada guardado.' : `Falta: ${ag.faltam.join(', ')}.`}</Text>
            <Button key="completar-memoria" label="Completar (5 min)" variant="primary" onPress={() => void enviar($, 'Quero completar a memória do meu negócio. Pergunte só o que falta.')} />
          </Box>
        ))}
        {mostra('barra-uso') && cartao('c-uso', 'Seu limite', (
          <Box flexDirection="column" gap={1}>
            {u.contexto !== null && <Progress label="Esta conversa" value={u.contexto / 100} valueText={`${Math.round(u.contexto)}%`} />}
            {u.cincoHoras !== null && <Progress label="5 horas" value={u.cincoHoras / 100} valueText={`${Math.round(u.cincoHoras)}%${reset ? ` · zera ${reset}` : ''}`} />}
            {u.semana !== null && <Progress label="Semana" value={u.semana / 100} valueText={`${Math.round(u.semana)}%`} />}
            {u.contexto === null && u.cincoHoras === null && <Text dimColor>Aparece depois da primeira resposta.</Text>}
            {(u.contexto ?? 0) >= 70 && <Text size="caption" color="warning">Conversa pesada: um /compact agora economiza.</Text>}
          </Box>
        ))}
        {mostra('barra-projetos') && projs.length > 0 && cartao('c-proj', 'Projetos recentes', (
          <Box flexDirection="column">
            {projs.slice(0, 4).map(p => (
              <Link key={`proj-${p.caminho}`} href={`file:///${p.caminho.replace(/\\/g, '/').replace(/^\/+/, '')}`}>
                {p.nome} <Text size="caption" dimColor>· {haQuanto(p.ultimo, agoraMs)}</Text>
              </Link>
            ))}
          </Box>
        ))}
        {mostra('barra-lembretes') && cartao('c-lemb', `Lembretes${pendentes.length ? ` (${pendentes.length})` : ''}`, (
          <Box flexDirection="column">
            {lista.length === 0 && <Text dimColor>Anote com /lembrete seu texto.</Text>}
            {lista.map(l => (
              <Button key={`lembrete-${l.id}`} plain
                onPress={() => void salvarLembretes($, all => (l.feito ? all.filter(x => x.id !== l.id) : all.map(x => (x.id === l.id ? { ...x, feito: true } : x))))}>
                {l.feito ? '✓ ' : '○ '}{l.texto} <Text dimColor>{l.feito ? '(apagar)' : ''}</Text>
              </Button>
            ))}
          </Box>
        ))}
        {mostra('barra-dica') && cartao('c-dica', '✦ Dica do dia', <Text dimColor>{dica}</Text>)}
      </Box>
    )

    const comandos = (
      <Box flexDirection="column" gap={1}>
        {GUIA.map(([grupo, cmds]) => cartao(`g-${grupo}`, grupo, (
          <Box flexDirection="column">
            {cmds.map(([c, o]) => (
              <Box key={`guia-${c}`} flexDirection="row" gap={1} alignItems="center">
                <Button key={`b-${c}`} label={c} variant="secondary" onPress={() => void preencher($, `${c} `)} />
                <Text size="caption" dimColor>{o}</Text>
              </Box>
            ))}
          </Box>
        )))}
        {cartao('g-skills', 'Suas skills', (
          <Box flexDirection="column" gap={1}>
            {skills.length > 0
              ? <Box flexDirection="row" gap={1} flexWrap="wrap">{skills.map(sk => <Button key={`skill-${sk}`} label={`/${sk}`} variant="secondary" onPress={() => void preencher($, `/${sk} `)} />)}</Box>
              : <Text dimColor>Digite / e o nome da skill, ex.: /roteiro-video.</Text>}
          </Box>
        ))}
        <Text size="caption" dimColor>Arquivos: @ e o caminho · parar uma resposta: Esc · um clique escreve o comando na caixa de mensagem.</Text>
      </Box>
    )

    const arquivos = cartao('c-caixa', `Caixa de entrada${cx.arquivos.length ? ` (${cx.arquivos.length})` : ''}`, (
      <Box flexDirection="column" gap={1}>
        {cx.arquivos.length === 0 && <Text dimColor>Jogue arquivos na pasta e o Claude analisa para você.</Text>}
        {cx.arquivos.slice(0, 8).map(a => (
          <Text key={`arq-${a.nome}`}>{a.nome} <Text size="caption" dimColor>· {tamanho(a.tamanho)} · {haQuanto(a.quando, agoraMs)}</Text></Text>
        ))}
        <Box flexDirection="row" gap={1} flexWrap="wrap">
          {cx.arquivos.length > 0 && (
            <Button key="analisar" label="Analisar os arquivos" variant="primary" onPress={() => void enviar($, `Leia os arquivos da minha caixa de entrada (${cx.pasta}) e me diga, para cada um, o que ele é e o que dá para fazer com ele. Depois pergunte o que eu quero fazer.`)} />
          )}
          <Button key="atualizar-caixa" label="Atualizar" variant="secondary" onPress={() => void lerCaixa($)} />
        </Box>
        {urlPasta && <Link href={urlPasta}>Abrir a pasta</Link>}
      </Box>
    ))

    const visual = (
      <Box flexDirection="column" gap={1}>
        {cartao('v-tema', 'Tema', <Box flexDirection="row" gap={1} flexWrap="wrap">{TEMAS.map(([id, rotulo]) => <Button key={`tema-${id}`} label={rotulo} variant="secondary" onPress={() => void trocarTema($, id)} />)}</Box>)}
        {windows && cartao('v-icone', 'Ícone do Claude', (
          <Box flexDirection="column" gap={1}>
            <Box flexDirection="row" gap={1} flexWrap="wrap">
              {ICONES.map(([id, rotulo, svg]) => (Svg
                ? <Button key={`icone-${id}`} plain onPress={() => void trocarIcone($, id, rotulo)}><Svg source={svg} alt={`Ícone ${rotulo}`} width={44} height={44} /></Button>
                : <Button key={`icone-${id}`} label={rotulo} variant="secondary" onPress={() => void trocarIcone($, id, rotulo)} />))}
            </Box>
            <Box flexDirection="row" gap={1} alignItems="center">
              <Button key="icone-original" label="Voltar ao original" variant="secondary" onPress={() => void trocarIcone($, 'original', 'original')} />
              <Text size="caption" dimColor>Muda na barra de tarefas, na hora.</Text>
            </Box>
          </Box>
        ))}
        {cartao('v-modelo', 'Modelo e conversa', (
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            <Button key="modelo" label="Trocar o modelo" variant="secondary" onPress={() => void preencher($, '/model ')} />
            <Button key="compactar" label="Compactar" variant="secondary" onPress={() => void preencher($, '/compact')} />
            <Button key="nova" label="Nova conversa" variant="secondary" onPress={() => void preencher($, '/clear')} />
            <Button key="config" label="Configurações" variant="secondary" onPress={() => void preencher($, '/config')} />
            <Button key="conectores" label="Conectores" variant="secondary" onPress={() => void preencher($, '/mcp')} />
          </Box>
        ))}
        {cartao('v-seguranca', 'Segurança', (
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            <Button key="backup" label="Fazer backup" variant="secondary" onPress={() => void preencher($, '/backup')} />
            <Button key="restaurar" label="Restaurar" variant="secondary" onPress={() => void preencher($, '/restaurar')} />
          </Box>
        ))}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={1} alignItems="flex-start">
          <Box flexGrow={1} flexDirection="column">
            <Text size="title" weight="bold">{saudacao(agora.getHours())}{nome ? `, ${nome}` : ''}!</Text>
            <Text size="caption" dimColor>{data}</Text>
          </Box>
          {!editandoAqui && <Button key="engrenagem" label="Ajustes" onPress={() => void editar($, 'barra')}>⚙</Button>}
        </Box>
        {editandoAqui && editor($, ui, gravados, aj, 'barra')}
        {!editandoAqui && mostra('barra-numeros') && <Box flexDirection="row" gap={1}>
          {numero('n-conv', cont.conversas, cont.conversas === 1 ? 'conversa hoje' : 'conversas hoje')}
          {numero('n-proj', projs.length, projs.length === 1 ? 'projeto' : 'projetos')}
          {numero('n-lemb', pendentes.length, pendentes.length === 1 ? 'lembrete' : 'lembretes')}
        </Box>}
        {!editandoAqui && <Box flexDirection="row" gap={1} flexWrap="wrap">
          {ABAS.map(([id, rotulo]) => (
            <Button key={`aba-${id}`} label={rotulo} variant={atual === id ? 'primary' : 'secondary'} onPress={() => void update($, aba, () => id)} />
          ))}
        </Box>}
        {!editandoAqui && atual === 'hoje' && hoje}
        {!editandoAqui && atual === 'comandos' && comandos}
        {!editandoAqui && atual === 'arquivos' && arquivos}
        {!editandoAqui && atual === 'visual' && visual}
      </Box>
    )
  })
}
