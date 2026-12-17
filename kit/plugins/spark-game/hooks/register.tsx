import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { SparkGameDados, SparkGameEstado } from '../types'
import {
  aplica,
  BONUS_DIA,
  coresDestravadas,
  DADOS_VAZIOS,
  hoje,
  LIMIARES,
  lerDados,
  noDia,
  premioDesafio,
  textoDesafio,
  type Resultado,
} from './desafios'

// Spark Game (Spark Arcade): um painel com quatro minijogos de Gaussian splats desenhados em ASCII, que
// correm enquanto o Claude trabalha (session.state = busy) e pausam quando ele termina ou precisa de você.
// O jogo em si é o módulo jogo.ts (um Client); aqui ficam o painel, o comando /jogo, o estado do Claude,
// os recordes, os desafios do dia e as faíscas.

const PAINEL = 'spark-game'
const TITULO = 'Spark Arcade'
const JOGOS = ['enxame', 'faisca', 'bugs', 'constelacao'] as const

const estado = atom({ plugin: 'spark-game', key: 'estado' } as const, 'idle' as SparkGameEstado)
const dados = atom({ plugin: 'spark-game', key: 'dados' } as const, DADOS_VAZIOS as SparkGameDados, { shape: 'dados-2' })
// Se o painel já abriu sozinho nesta conversa (só abre sozinho uma vez).
const aberto = atom({ plugin: 'spark-game', key: 'aberto' } as const, false)

function lerResultado(v: unknown): Resultado | null {
  const o = (v ?? {}) as Record<string, unknown>
  if (o.tipo !== 'fim' || !JOGOS.includes(o.jogo as (typeof JOGOS)[number])) return null
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.min(100000, Math.floor(x)) : 0)

  return {
    jogo: o.jogo as Resultado['jogo'],
    pontos: n(o.pontos),
    ideias: n(o.ideias),
    comboMax: n(o.comboMax),
    bugs: n(o.bugs),
    errosIdeia: n(o.errosIdeia),
    nivel: n(o.nivel),
    acertos: n(o.acertos),
    onda: n(o.onda),
    abates: n(o.abates),
  }
}

// O que o painel recebe: só dados prontos para mostrar.
function propsDoJogo(agora: SparkGameEstado, d: SparkGameDados) {
  const cores = coresDestravadas(d.faiscas)

  return {
    estado: agora,
    recordes: d.recordes,
    faiscas: d.faiscas,
    cor: Math.min(d.cor, cores - 1),
    cores,
    proxima: cores < LIMIARES.length ? LIMIARES[cores]! - d.faiscas : 0,
    bonus: BONUS_DIA,
    desafios: d.desafios.map(x => ({
      texto: textoDesafio(x),
      progresso: x.progresso,
      meta: x.meta,
      feito: x.feito,
      premio: premioDesafio(x),
    })),
  }
}

// Guarda os dados na sessão e entre sessões.
async function salva($: EngineInterface, novo: SparkGameDados) {
  await update($, dados, () => novo)
  await $.store.set('dados', novo)
}

export const register: Register = (on, options) => {
  const abrirSozinho = (options as Record<string, unknown>).abrir !== false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'jogo',
      description: 'Abre o Spark Arcade, os minijogos que rodam enquanto o Claude trabalha',
    })
    const salvo = lerDados(await $.store.get('dados'), await $.store.get('recorde'))
    await update($, dados, () => noDia(salvo, hoje()))
    const agora = (await $.session.info()).state?.status
    if (agora) await update($, estado, () => agora)

    return next(e)
  })

  on('command.run', { command: 'jogo' }, async $ => {
    const d = await read($, dados)
    const dia = hoje()
    if (d.dia !== dia) await salva($, noDia(d, dia))
    // Pedido pela pessoa: abre na janela inteira (Esc volta ao painel do lado).
    const { isPlaced } = await $.ui.open({ id: PAINEL, title: TITULO, placement: 'full', focus: true })

    return {
      text: isPlaced
        ? 'Spark Arcade aberto. Os jogos correm enquanto o Claude trabalha; Esc volta ao chat.'
        : 'Esta tela não mostra painéis: o Spark Arcade roda no app do Claude para desktop e no terminal.',
    }
  })

  on('session.state', async ($, e, next) => {
    await update($, estado, () => e.status)
    if (e.status === 'busy' && abrirSozinho && !(await read($, aberto))) {
      await update($, aberto, () => true)
      void $.ui.open({ id: PAINEL, title: TITULO })
    }

    return next(e)
  })

  // O jogo avisa quando uma partida acaba e quando a pessoa troca a cor da faísca.
  on('ui.message', async ($, e, next) => {
    if (e.requestId !== PAINEL) return next(e)
    const dado = (e.data ?? {}) as Record<string, unknown>
    if (dado.tipo === 'cor' && typeof dado.cor === 'number' && Number.isFinite(dado.cor)) {
      const d = await read($, dados)
      const cor = Math.max(0, Math.min(coresDestravadas(d.faiscas) - 1, Math.floor(dado.cor)))
      if (cor !== d.cor) await salva($, { ...d, cor })

      return next(e)
    }
    const r = lerResultado(dado)
    if (r) {
      const antes = await read($, dados)
      const { dados: depois, cumpridos, ganhou, recorde } = aplica(antes, r, hoje())
      await salva($, depois)
      if (cumpridos.length > 0) {
        $.ui.toast(`Desafio cumprido: ${cumpridos.join(' · ')} (+${ganhou} faíscas)`)
      } else if (recorde && antes.partidas > 0) {
        $.ui.toast(`Spark Arcade: novo recorde, ${r.pontos} pontos!`)
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PAINEL }, async ($, e) => {
    const agora = await read($, estado)
    const d = await read($, dados)
    const melhor = Math.max(d.recordes.enxame, d.recordes.faisca, d.recordes.bugs, d.recordes.constelacao)
    if (e.surface !== 'desktop' && e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)

      return <Text>O Spark Arcade roda no app do Claude para desktop e no terminal. Faíscas: {String(d.faiscas)}.</Text>
    }
    if (e.props.placement === 'widget') {
      const { Text } = $.ui.resolve(e)
      const feitos = d.desafios.filter(x => x.feito).length

      return (
        <Text color="#e0a33b">
          ✦ Spark Arcade · {String(d.faiscas)} faíscas · desafios {String(feitos)}/{String(d.desafios.length)} · melhor {String(melhor)}
        </Text>
      )
    }
    const { Box, Client } = $.ui.resolve(e)
    // Sem altura, a região do Client fica do tamanho do que ele desenha, e o jogo desenha do
    // tamanho da região: os dois ficavam presos nas 14 linhas mínimas. A altura vem do corpo do painel.
    const linhas = Math.max(14, Math.floor(e.props.scroll.bodyRows))

    // `mono` põe o jogo na grade de caracteres monoespaçados: o desenho é ASCII, como num terminal.
    return (
      <Box mono flexDirection="column" flexGrow={1} height={linhas} backgroundColor="#0b0907">
        <Client key="jogo" module="./jogo.ts" props={propsDoJogo(agora, d)} width="100%" height={linhas} flexGrow={1} autoFocus />
      </Box>
    )
  })
}
