import { expect, test } from 'claude-code/testing'

const icone = (args: string) => ({ command: 'icone', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } }) as const
const opcao = (value: string) => ({ key: 'boost-temas.icone', value, previous: 'original', provider: { plugin: 'boost-temas', tier: 'user' }, origin: { kind: 'composer' } }) as const

// Um Windows de mentira: guarda os programas chamados e as opções gravadas.
function windows(on: any, resposta: object, env: Record<string, string> = { USERPROFILE: 'C:\\Users\\ana', OS: 'Windows_NT' }, escolha = '') {
  const visto = { programas: [] as string[][], opcoes: [] as [string, unknown][] }
  on('env.get', (_: unknown, e: { name: string }) => ({ value: env[e.name] }))
  on('fs.read', () => ({ value: escolha }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    visto.programas.push([...e.argv])
    return { value: { exitCode: 0, stdout: `${JSON.stringify(resposta)}\r\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('config.set', (_: unknown, e: { key: string; value: unknown }) => { visto.opcoes.push([e.key, e.value]); return { value: e.value } })
  return visto
}

test('/icone synthwave chama o script e grava a opção', async ($, on) => {
  const visto = windows(on, { ok: true, id: 'synthwave' })
  const r = await $.command.run(icone('Synthwave'))
  expect(visto.programas.length).toBe(1)
  expect(visto.programas[0]![0]).toBe('powershell.exe')
  expect(visto.programas[0]!.at(-1)).toBe('synthwave')
  expect(visto.programas[0]!.at(-2)!.endsWith('icone.ps1')).toBe(true)
  expect(visto.opcoes).toEqual([['boost-temas.icone', 'synthwave']])
  expect(r.text).toMatch(/Ícone trocado/)
})

test('/icone com um .ico da pessoa grava "meu"', async ($, on) => {
  const visto = windows(on, { ok: true, id: 'meu' })
  await $.command.run(icone('"C:\\fotos\\meu icone.ico"'))
  expect(visto.programas[0]!.at(-1)).toBe('C:\\fotos\\meu icone.ico')
  expect(visto.opcoes).toEqual([['boost-temas.icone', 'meu']])
})

test('se o script falha, diz o motivo e não grava nada', async ($, on) => {
  const visto = windows(on, { ok: false, erro: 'Falta o .NET Framework 4 neste Windows.' })
  const r = await $.command.run(icone('neon'))
  expect(r.text).toBe('Falta o .NET Framework 4 neste Windows.')
  expect(visto.opcoes).toEqual([])
})

test('sem nome lista os ícones, nome errado não roda nada, fora do Windows avisa', async ($, on) => {
  const env: Record<string, string> = { USERPROFILE: 'C:\\Users\\ana', OS: 'Windows_NT' }
  const visto = windows(on, { ok: true }, env, 'neon\nC:\\x.ico\n')
  expect((await $.command.run(icone(''))).text).toMatch(/Agora: \*\*neon\*\*/)
  expect((await $.command.run(icone('abacaxi'))).text).toMatch(/Não conheço/)
  delete env.OS
  expect((await $.command.run(icone('neon'))).text).toMatch(/só funciona no Windows/)
  expect(visto.programas).toEqual([])
})

test('a escolha no /config ou no painel troca o ícone antes de gravar, e recusa se der errado', async ($, on) => {
  const resposta: { ok: boolean; erro?: string } = { ok: true }
  const visto = windows(on, resposta)
  expect(await $.config.set(opcao('brasil'))).toEqual({ value: 'brasil' })
  expect(visto.programas[0]!.at(-1)).toBe('brasil')
  resposta.ok = false
  resposta.erro = 'O lançador não respondeu.'
  expect(await $.config.set(opcao('neon'))).toEqual({ deny: 'O lançador não respondeu.' })
  expect(visto.opcoes).toEqual([['boost-temas.icone', 'brasil']])
})
