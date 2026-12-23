import { expect, test } from 'claude-code/testing'

import { aplica, DADOS_VAZIOS, desafiosDoDia, lerDados } from '../hooks/desafios'

const PAINEL = {
  plugin: 'spark-game',
  component: 'Pane',
  requestId: 'spark-game',
  props: {
    title: 'Spark Arcade',
    isFocused: false,
    bodyColumns: 64,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('o painel mostra o jogo no desktop e no terminal, e um aviso no celular', async ($, on) => {
  on('command.register', () => ({ value: { command: 'jogo' } }))
  on('store.get', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PAINEL, surface })
    expect(await ui.find({ type: 'Client' })).toBeDefined()
    await ui.unmount()
  }
  const ui = await $.ui.mount({ ...PAINEL, surface: 'mobile' })
  expect((await ui.find({ type: 'Text', text: /desktop/ }))?.text).toContain('Spark Arcade')
  await ui.unmount()
})

test('o recorde do formato antigo é lido e um valor estranho vira zero', async ($, on) => {
  on('command.register', () => ({ value: { command: 'jogo' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: e.key === 'recorde' ? { melhor: 7, partidas: 'x' } : { faiscas: -3, recordes: 'x' } }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PAINEL, surface: 'desktop', props: { ...PAINEL.props, placement: 'widget' } })
  const texto = (await ui.find({ type: 'Text', text: /Spark Arcade/ }))?.text ?? ''
  expect(texto).toContain('0 faíscas')
  expect(texto).toContain('melhor 7')
  await ui.unmount()
})

test('/jogo abre o painel na janela inteira', async ($, on) => {
  let pedido: { placement?: string } | null = null
  on('command.register', () => ({ value: { command: 'jogo' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.open', (_, e) => {
    pedido = e

    return { value: { isPlaced: true } }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run({
    command: 'jogo',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 120 },
  })
  expect(pedido).not.toBeNull()
  expect(pedido!.placement).toBe('full')
  expect(JSON.stringify(r)).toContain('Spark Arcade')
})

test('uma partida de Caça-bugs vira recorde, progresso nos desafios e fica guardada', async ($, on) => {
  let salvo: unknown = null
  on('command.register', () => ({ value: { command: 'jogo' } }))
  on('store.get', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.set', (_, e) => {
    if (e.key === 'dados') salvo = e.value

    return { value: undefined }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PAINEL, surface: 'desktop' })
  await ui.post({ tipo: 'fim', jogo: 'bugs', pontos: 100, bugs: 100, errosIdeia: 0 })
  const d = lerDados(salvo)
  expect(d.recordes.bugs).toBe(100)
  expect(d.partidas).toBe(1)
  expect(d.desafios.find(x => x.id.startsWith('b-'))?.feito).toBe(true)
  expect(d.faiscas).toBeGreaterThan(0)
  await ui.unmount()
})

test('quatro desafios por dia, um de cada jogo, e o bônus quando cumpre todos', () => {
  const dia = '2026-12-15'
  const lista = desafiosDoDia(dia)
  expect(lista.map(x => x.id[0]).sort().join('')).toBe('bcef')
  expect(desafiosDoDia(dia)).toEqual(lista)

  let d = aplica(DADOS_VAZIOS, { jogo: 'faisca', pontos: 100, ideias: 100, comboMax: 9 }, dia).dados
  d = aplica(d, { jogo: 'bugs', pontos: 100, bugs: 100, errosIdeia: 0 }, dia).dados
  d = aplica(d, { jogo: 'constelacao', pontos: 12, nivel: 12, acertos: 100 }, dia).dados
  const ultimo = aplica(d, { jogo: 'enxame', pontos: 2000, onda: 9, abates: 200 }, dia)
  expect(ultimo.dados.desafios.every(x => x.feito)).toBe(true)
  expect(ultimo.ganhou).toBeGreaterThan(20)
  expect(ultimo.dados.recordes).toEqual({ enxame: 2000, faisca: 100, bugs: 100, constelacao: 12 })
})

test('o jogo desenha o menu em ASCII e abre um jogo pela tecla', async ($, on) => {
  on('command.register', () => ({ value: { command: 'jogo' } }))
  on('store.get', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PAINEL, surface })
    await ui.resize({ columns: 100, rows: 32 })
    const menu = JSON.stringify(await ui.drawn({ in: 'jogo' }))
    expect(menu).toContain('S P A R K')
    expect(menu).toContain('DESAFIOS DE HOJE')
    expect(menu.length).toBeLessThan(100000)
    await ui.key({ key: '3' })
    const jogo = JSON.stringify(await ui.drawn({ in: 'jogo' }))
    expect(jogo).toContain('CAÇA-BUGS')
    // num teste o Claude não está trabalhando: o jogo espera
    expect(jogo).toContain('Pausado')
    await ui.key({ key: 'm' })
    expect(JSON.stringify(await ui.drawn({ in: 'jogo' }))).toContain('S P A R K')
    await ui.unmount()
  }
})
