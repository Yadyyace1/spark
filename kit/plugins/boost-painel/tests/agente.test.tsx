import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const PAINEL = {
  plugin: 'boost-painel', component: 'Pane', requestId: 'boost-hoje',
  props: { title: 'Hoje', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const MEMORIA = `# Memória do negócio de Ana
<!-- spark:memoria-inicial -->

## O negócio
- Flor da Serra, floricultura

## Clientes

## Tom de voz

## Anotações (o Spark acrescenta aqui, com a data)
- 19/12/2026: criada.
`
const TAREFAS = { proximo: 4, tarefas: [
  { id: 1, texto: 'Responder o orçamento da Júlia', criada: '2026-12-10', para: '2026-12-11' },
  { id: 2, texto: 'Já feita', criada: '2026-12-10', feita: '2026-12-11' },
  { id: 3, texto: 'Legendas da semana', criada: '2026-12-12' },
] }

// Um computador de mentira: só os dois arquivos do Spark Agente, pelo nome (o caminho muda com o sistema).
const nomeDe = (caminho: string) => caminho.split(/[\\/]/).pop()!
function computador(on: On, arquivos: Record<string, string>) {
  const enviados: string[] = []
  on('env.get', (_, e) => ({ value: e.name === 'SPARK_HOME' ? '/spark' : e.name === 'HOME' ? '/casa' : undefined }))
  on('clock.now', () => ({ value: Date.UTC(2026, 11, 19, 15) }))
  on('fs.read', (_, e) => {
    if (!(nomeDe(e.path) in arquivos)) throw new Error('não existe')
    return { value: arquivos[nomeDe(e.path)]! }
  })
  on('fs.write', (_, e) => { arquivos[nomeDe(e.path)] = e.text; return { value: undefined } })
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({ value: [] }))
  on('prompt.submit', (_, e) => { enviados.push(e.text); return { text: e.text } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.usage', () => ({ value: { context: {}, rateLimits: [] } as never }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  return enviados
}

test('mostra as tarefas abertas e o que falta na memória; concluir grava no arquivo', async ($, on) => {
  const arquivos: Record<string, string> = { 'negocio.md': MEMORIA, 'tarefas.json': JSON.stringify(TAREFAS) }
  computador(on, arquivos)
  await $.session.start({ cwd: '/casa/projeto', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PAINEL, surface: 'desktop' })
  const tela = async () => (await ui.findAll({ type: 'Text' })).map(x => x.text).join(' | ') + JSON.stringify(await ui.drawn())
  expect(await tela()).toContain('Responder o orçamento da Júlia')
  expect(await tela()).toContain('atrasada, era')
  expect(await tela()).not.toContain('Já feita')
  expect(await tela()).toContain('1 de 3')
  expect(await tela()).toContain('clientes, tom de voz')
  await ui.press({ key: 'tarefa-feita-1' })
  const salvo = JSON.parse(arquivos['tarefas.json']!)
  expect(salvo.tarefas.find((t: { id: number }) => t.id === 1).feita).toBe('2026-12-19')
  expect(salvo.proximo).toBe(4)
  expect(await tela()).not.toContain('Responder o orçamento da Júlia')
  expect(await tela()).toContain('Legendas da semana')
  await ui.unmount()
})

test('sem o Spark Agente, os cartões dele não aparecem', async ($, on) => {
  computador(on, {})
  await $.session.start({ cwd: '/casa/projeto', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PAINEL, surface: 'desktop' })
  expect(JSON.stringify(await ui.drawn())).not.toContain('Tarefas do Spark')
  await ui.unmount()
})
