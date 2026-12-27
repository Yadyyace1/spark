import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const VISTA = { bodyColumns: 60, scroll: { offset: 0, bodyRows: 40 }, view: {} } as const
const BARRA = { plugin: 'boost-painel', component: 'Pane', requestId: 'boost-hoje', props: { title: 'Hoje', isFocused: false, placement: 'dock', ...VISTA } } as const
const TOPO = { plugin: 'boost-painel', component: 'AbovePrompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, ...VISTA } } as const

// Um Claude de mentira: guarda o que foi gravado, aberto, fechado e avisado.
function claude(on: On, recusar = false) {
  const visto = { opcoes: [] as [string, unknown][], painel: [] as string[], avisos: [] as string[], guardado: {} as Record<string, unknown> }
  on('env.get', (_, e) => ({ value: e.name === 'HOME' ? '/casa' : undefined }))
  on('clock.now', () => ({ value: Date.UTC(2026, 11, 27, 15) }))
  on('fs.read', () => { throw new Error('não existe') })
  on('fs.write', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { context: {}, rateLimits: [] } as never }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('store.get', (_, e) => ({ value: visto.guardado[e.key] }) as never)
  on('store.set', (_, e) => { visto.guardado[e.key] = e.value; return { value: undefined } })
  on('config.set', (_, e) => {
    if (recusar) return { deny: 'travado' }
    visto.opcoes.push([e.key, e.value])
    return { value: e.value }
  })
  on('ui.open', () => { visto.painel.push('abriu'); return { value: { isPlaced: true } } })
  on('ui.close', () => { visto.painel.push('fechou'); return { value: undefined } })
  on('ui.toast', (_, e) => { visto.avisos.push(String((e as { text?: string }).text)); return { value: undefined } })
  return visto
}
const INICIO = { cwd: '/casa/projeto', surface: 'desktop', isInteractive: true } as const

for (const surface of ['desktop', 'terminal'] as const) {
  test(`parte de cima: a engrenagem abre os ajustes, Tirar esconde e Mostrar traz de volta (${surface})`, async ($, on) => {
    const visto = claude(on)
    await $.session.start(INICIO)
    const topo = await $.ui.mount({ ...TOPO, surface })
    expect(await topo.find({ key: 'pedido-inicio' })).toBeDefined()
    await topo.press({ key: 'ini-engrenagem' })
    expect(await topo.find({ key: 'ver-topo-nao' })).toBeDefined()
    expect(await topo.find({ key: 'pedido-inicio' })).toBeUndefined()
    await topo.press({ key: 'ver-topo-nao' })
    expect(await topo.find({ key: 'ver-topo-nao' })).toBeUndefined()
    expect(await topo.find({ key: 'ini-engrenagem' })).toBeUndefined()
    expect(visto.opcoes).toEqual([['boost-painel.inicio', false]])
    expect(visto.avisos.at(-1)).toContain('/painel ajustes')

    const r = await $.command.run({ command: 'painel', args: 'ajustes' } as never) as { text?: string }
    expect(r.text).toContain('ajustes')
    const barra = await $.ui.mount({ ...BARRA, surface })
    await barra.press({ key: 'ver-topo-sim' })
    expect(await topo.find({ key: 'pedido-inicio' })).toBeDefined()
    expect(visto.opcoes.at(-1)).toEqual(['boost-painel.inicio', true])
    await barra.unmount(); await topo.unmount()
  })
}

test('barra da direita: abre sozinha ou só quando a pessoa pedir', async ($, on) => {
  const visto = claude(on)
  await $.session.start(INICIO)
  expect(visto.painel).toEqual([]) // o padrão é não abrir sozinha
  const barra = await $.ui.mount({ ...BARRA, surface: 'desktop' })
  await barra.press({ key: 'engrenagem' })
  await barra.press({ key: 'ver-barra-sim' })
  await barra.press({ key: 'ver-barra-nao' })
  expect(visto.opcoes).toEqual([['boost-painel.abrir', true], ['boost-painel.abrir', false]])
  expect(visto.painel).toEqual(['abriu', 'fechou'])
  await $.command.run({ command: 'lembrete', args: 'pagar a luz' } as never)
  expect(visto.painel).toEqual(['abriu', 'fechou']) // o lembrete não traz a barra de volta
  await $.command.run({ command: 'painel', args: '' } as never)
  expect(visto.painel.at(-1)).toBe('abriu')
  expect(await barra.find({ key: 'ver-barra-sim' })).toBeUndefined() // o /painel puro abre fora da edição
  await barra.unmount()
})

test('cada parte some e volta, e tudo escondido mostra o caminho de volta', async ($, on) => {
  const visto = claude(on)
  await $.session.start(INICIO)
  const barra = await $.ui.mount({ ...BARRA, surface: 'desktop' })
  const tela = async () => JSON.stringify(await barra.drawn())
  expect(await tela()).toContain('Dica do dia')
  await barra.press({ key: 'engrenagem' })
  await barra.press({ key: 'parte-barra-dica' })
  expect(visto.opcoes).toEqual([['boost-painel.ocultar', 'barra-dica']])
  await barra.press({ key: 'ajustes-pronto' })
  expect(await tela()).not.toContain('Dica do dia')
  await barra.press({ key: 'engrenagem' })
  await barra.press({ key: 'parte-barra-dica' })
  expect(visto.opcoes.at(-1)).toEqual(['boost-painel.ocultar', '|'])
  for (const p of ['numeros', 'pedido', 'tarefas', 'memoria', 'uso', 'projetos', 'lembretes', 'dica']) await barra.press({ key: `parte-barra-${p}` })
  await barra.press({ key: 'ajustes-pronto' })
  expect(await tela()).toContain('Tudo escondido por aqui')
  expect(await barra.find({ key: 'engrenagem' })).toBeDefined()
  await barra.unmount()
})

test('edita o nome, os atalhos e as skills', async ($, on) => {
  const visto = claude(on)
  await $.session.start(INICIO)
  const topo = await $.ui.mount({ ...TOPO, surface: 'desktop' })
  const tela = async () => JSON.stringify(await topo.drawn())
  await topo.press({ key: 'ini-engrenagem' })
  await topo.input({ key: 'ajuste-nome', text: ' Ana ' })
  for (let n = 4; n > 0; n--) await topo.press({ key: 'atalho-0-tirar' })
  expect(visto.opcoes.at(-1)).toEqual(['boost-painel.atalhos', '|'])
  await topo.input({ key: 'novo-atalho-0', text: 'Ver a agenda | de hoje' })
  await topo.input({ key: 'nova-skill-0', text: 'Bom dia!' })
  expect(visto.avisos.at(-1)).toContain('só o nome da skill')
  await topo.input({ key: 'nova-skill-0', text: '/bom-dia' })
  expect(visto.opcoes).toContainEqual(['boost-painel.nome', 'Ana'])
  expect(visto.opcoes).toContainEqual(['boost-painel.atalhos', 'Ver a agenda de hoje'])
  expect(visto.opcoes.at(-1)).toEqual(['boost-painel.skills', 'bom-dia'])
  await topo.press({ key: 'ajustes-pronto' })
  expect(await tela()).toContain('Ana')
  expect(await tela()).toContain('Ver a agenda de hoje')
  expect(await tela()).toContain('/bom-dia')
  await topo.unmount()
})

test('"Esconder por agora" não atrapalha o Mostrar; com a conversa andando, avisa que volta na próxima', async ($, on) => {
  const visto = claude(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start(INICIO)
  const topo = await $.ui.mount({ ...TOPO, surface: 'desktop' })
  const barra = await $.ui.mount({ ...BARRA, surface: 'desktop' })
  await topo.press({ key: 'ini-esconder' })
  expect(await topo.find({ key: 'ini-engrenagem' })).toBeUndefined()
  await barra.press({ key: 'engrenagem' })
  await barra.press({ key: 'ver-topo-sim' })
  expect(await topo.find({ key: 'ini-engrenagem' })).toBeDefined()
  expect(visto.avisos).toEqual([])
  await $.prompt.submit({ text: 'oi' } as never)
  await barra.press({ key: 'ver-topo-sim' })
  expect(visto.avisos.at(-1)).toContain('conversa nova')
  await barra.unmount(); await topo.unmount()
})

test('se não der para gravar, avisa e vale só nesta conversa', async ($, on) => {
  const visto = claude(on, true)
  await $.session.start(INICIO)
  const topo = await $.ui.mount({ ...TOPO, surface: 'desktop' })
  await topo.press({ key: 'ini-engrenagem' })
  await topo.press({ key: 'parte-topo-atalhos' })
  expect(visto.avisos).toEqual(['Não consegui salvar esse ajuste: ele vale só nesta conversa.'])
  await topo.press({ key: 'ajustes-pronto' })
  expect(await topo.find({ key: 'ini-atalho-0' })).toBeUndefined()
  await topo.unmount()
})

test('recarregar o plugin (um ajuste gravado) não conta outra conversa', async ($, on) => {
  const visto = claude(on)
  await $.session.start(INICIO)
  await $.session.start(INICIO)
  expect((visto.guardado.contagem as { conversas: number }).conversas).toBe(1)
})
