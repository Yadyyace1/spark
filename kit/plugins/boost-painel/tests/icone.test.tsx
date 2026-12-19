import { expect, test } from 'claude-code/testing'

const PAINEL = {
  plugin: 'boost-painel', component: 'Pane', requestId: 'boost-hoje',
  props: { title: 'Hoje', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const surface of ['desktop', 'terminal'] as const) {
  test(`aba Visual: um clique no ícone grava a opção do boost-temas (${surface})`, async ($, on) => {
    const opcoes: [string, unknown][] = []
    const avisos: string[] = []
    on('env.get', (_: unknown, e: { name: string }) => ({ value: e.name === 'OS' ? 'Windows_NT' : 'C:\\Users\\ana' }))
    on('clock.now', () => ({ value: 1_797_000_000_000 }))
    on('config.set', (_: unknown, e: { key: string; value: unknown }) => { opcoes.push([e.key, e.value]); return { value: e.value as string } })
    on('ui.toast', (_: unknown, e: { text?: string }) => { avisos.push(String(e.text)); return { value: undefined } })
    const ui = await $.ui.mount({ ...PAINEL, surface })
    await ui.press({ key: 'aba-visual' })
    await ui.press({ key: 'icone-synthwave' })
    expect(opcoes).toEqual([['boost-temas.icone', 'synthwave']])
    await ui.press({ key: 'icone-original' })
    expect(opcoes.at(-1)).toEqual(['boost-temas.icone', 'original'])
    await ui.unmount()
  })
}
