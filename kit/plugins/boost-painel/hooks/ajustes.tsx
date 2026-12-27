import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface } from 'claude-code'

import type { Ajustes, Editando, Inicio } from '../types'

// A engrenagem do Spark: o que aparece na parte de cima do chat e na barra da direita, o nome, os atalhos e as
// skills. Cada escolha vale na hora e fica gravada nas opções do plugin (as mesmas do /config e do assistente).
const ajustes = atom({ plugin: 'boost-painel', key: 'ajustes' } as const, null as Ajustes | null, { shape: 'ajustes-1' })
const editando = atom({ plugin: 'boost-painel', key: 'editando' } as const, 'nao' as Editando, { shape: 'editando-1' })
const inicio = atom({ plugin: 'boost-painel', key: 'inicio' } as const, { mensagens: 0, oculto: false } as Inicio, { shape: 'inicio-1' })

export const PAINEL = 'boost-hoje'

type Lugar = Exclude<Editando, 'nao'>
type Campo = 'nome' | 'atalhos' | 'skills' | 'abrir' | 'inicio' | 'ocultar'

export const PARTES: Record<Lugar, [string, string][]> = {
  topo: [['topo-saudacao', 'Saudação e uso'], ['topo-pedido', 'Campo do pedido'], ['topo-atalhos', 'Atalhos'], ['topo-skills', 'Skills'], ['topo-botoes', 'Botões de baixo']],
  barra: [['barra-numeros', 'Números do dia'], ['barra-pedido', 'O que vamos criar?'], ['barra-tarefas', 'Tarefas do Spark'], ['barra-memoria', 'Memória do negócio'], ['barra-uso', 'Seu limite'], ['barra-projetos', 'Projetos recentes'], ['barra-lembretes', 'Lembretes'], ['barra-dica', 'Dica do dia']],
}
const TODAS = [...PARTES.topo, ...PARTES.barra].map(([id]) => id)
export const MAX_ATALHOS = 6
export const MAX_SKILLS = 12
const SKILL = /^[a-z0-9][a-z0-9:_-]*$/

const lista = (v: unknown) => String(v ?? '').split('|').map(s => s.trim()).filter(Boolean)
// Uma lista vazia vira "|": um texto vazio poderia ser lido como "sem escolha" e trazer o padrão de volta.
const texto = (l: string[]) => l.join('|') || '|'

export function deOpcoes(o: Record<string, unknown>): Ajustes {
  return {
    nome: String(o.nome ?? '').trim(),
    atalhos: lista(o.atalhos).slice(0, MAX_ATALHOS),
    skills: lista(o.skills).filter(s => SKILL.test(s)).slice(0, MAX_SKILLS),
    barra: o.abrir === true,
    topo: o.inicio !== false,
    ocultos: lista(o.ocultar).filter(id => TODAS.includes(id)),
  }
}

export async function lerAjustes($: EngineInterface, padrao: Ajustes): Promise<Ajustes> {
  return (await read($, ajustes)) ?? padrao
}

// No começo da conversa e sempre que uma opção muda (o Claude recarrega o plugin): vale o que está gravado.
export async function iniciarAjustes($: EngineInterface, gravados: Ajustes) {
  await update($, ajustes, () => gravados)
}

export async function lerEdicao($: EngineInterface): Promise<Editando> {
  return read($, editando)
}

export async function editar($: EngineInterface, onde: Editando) {
  await update($, editando, () => onde)
}

// Muda na tela primeiro e grava depois. Se não der para gravar, vale só nesta conversa, e a pessoa fica sabendo.
async function mudar($: EngineInterface, padrao: Ajustes, campo: Campo, mudanca: (a: Ajustes) => Ajustes) {
  await update($, ajustes, a => mudanca(a ?? padrao))
  const novo = await lerAjustes($, padrao)
  const value = { nome: novo.nome, atalhos: texto(novo.atalhos), skills: texto(novo.skills), abrir: novo.barra, inicio: novo.topo, ocultar: texto(novo.ocultos) }[campo]
  const r = await $.config.set({ key: `boost-painel.${campo}`, value }).catch(() => ({ deny: 'erro' }))
  if ('deny' in r && r.deny) $.ui.toast('Não consegui salvar esse ajuste: ele vale só nesta conversa.')
}

// A parte de cima só existe enquanto a conversa está vazia, e "Esconder por agora" vale até a próxima.
export async function lerInicio($: EngineInterface): Promise<Inicio> {
  return read($, inicio)
}

export async function mudarInicio($: EngineInterface, mudanca: (i: Inicio) => Inicio) {
  await update($, inicio, mudanca)
}

export async function abrir($: EngineInterface) {
  return $.ui.open({ id: PAINEL, title: 'Hoje' })
}

export async function mostrarTopo($: EngineInterface, padrao: Ajustes, sim: boolean) {
  await mudar($, padrao, 'inicio', a => ({ ...a, topo: sim }))
  if (sim) {
    await mudarInicio($, i => ({ ...i, oculto: false }))
    if ((await lerInicio($)).mensagens > 0) $.ui.toast('A parte de cima volta quando você abrir uma conversa nova.')
    return
  }
  if ((await lerEdicao($)) === 'topo') await editar($, 'nao')
  $.ui.toast('Tirei a parte de cima. Para trazer de volta: /painel ajustes.')
}

export async function mostrarBarra($: EngineInterface, padrao: Ajustes, sim: boolean) {
  await mudar($, padrao, 'abrir', a => ({ ...a, barra: sim }))
  if (sim) { await abrir($); return }
  if ((await lerEdicao($)) === 'barra') await editar($, 'nao')
  await $.ui.close({ id: PAINEL })
  $.ui.toast('Tirei a barra da direita. Ela só abre quando você pedir, com /painel.')
}

/** A área de edição que a engrenagem abre, dentro do próprio painel. */
export function editor($: EngineInterface, ui: ElementTable, padrao: Ajustes, aj: Ajustes, onde: Lugar) {
  const { Box, Text, Button, Input } = ui
  // Duas escolhas lado a lado; a que vale agora fica destacada.
  const escolha = (chave: string, titulo: string, agora: boolean, sim: string, nao: string, aoEscolher: (v: boolean) => Promise<void>) => (
    <Box key={chave} flexDirection="row" gap={1} flexWrap="wrap" alignItems="center">
      <Box flexGrow={1}><Text>{titulo}</Text></Box>
      <Button key={`${chave}-sim`} label={sim} variant={agora ? 'primary' : 'secondary'} onPress={() => void aoEscolher(true)} />
      <Button key={`${chave}-nao`} label={nao} variant={agora ? 'secondary' : 'primary'} onPress={() => void aoEscolher(false)} />
    </Box>
  )
  const removivel = (chave: string, rotulo: string, tirar: () => Promise<void>) => (
    <Box key={chave} flexDirection="row" gap={1} alignItems="center">
      <Box flexGrow={1}><Text>{rotulo}</Text></Box>
      <Button key={`${chave}-tirar`} label="Tirar" variant="secondary" onPress={() => void tirar()} />
    </Box>
  )
  const alternar = (id: string) => mudar($, padrao, 'ocultar', a => ({ ...a, ocultos: a.ocultos.includes(id) ? a.ocultos.filter(x => x !== id) : [...a.ocultos, id] }))
  const novoAtalho = async (v: string) => {
    const t = v.replace(/[|\s]+/g, ' ').trim().slice(0, 80)
    if (t && !aj.atalhos.includes(t)) await mudar($, padrao, 'atalhos', a => ({ ...a, atalhos: [...a.atalhos, t].slice(0, MAX_ATALHOS) }))
  }
  const novaSkill = async (v: string) => {
    const s = v.trim().replace(/^\//, '').toLowerCase()
    if (!s || aj.skills.includes(s)) return
    if (!SKILL.test(s)) { $.ui.toast('Escreva só o nome da skill, por exemplo: bom-dia'); return }
    await mudar($, padrao, 'skills', a => ({ ...a, skills: [...a.skills, s].slice(0, MAX_SKILLS) }))
  }
  return (
    <Box key="editor" flexDirection="column" gap={1}>
      <Box flexDirection="row" gap={1} alignItems="center">
        <Box flexGrow={1}><Text weight="semibold">⚙ Ajustes</Text></Box>
        <Button key="ajustes-pronto" label="Pronto" variant="primary" onPress={() => void editar($, 'nao')} />
      </Box>
      {escolha('ver-topo', 'Parte de cima do chat', aj.topo, 'Mostrar', 'Tirar', v => mostrarTopo($, padrao, v))}
      {escolha('ver-barra', 'Barra da direita', aj.barra, 'Abrir sozinha', 'Só quando eu pedir', v => mostrarBarra($, padrao, v))}
      <Text size="caption" dimColor>Tirou as duas? Digite /painel ajustes para voltar aqui.</Text>
      <Text weight="semibold">{onde === 'topo' ? 'O que aparece aqui em cima' : 'O que aparece na barra'}</Text>
      <Box flexDirection="row" gap={1} flexWrap="wrap">
        {PARTES[onde].map(([id, rotulo]) => (
          <Button key={`parte-${id}`} label={aj.ocultos.includes(id) ? `${rotulo} (escondido)` : `✓ ${rotulo}`} variant="secondary" dimColor={aj.ocultos.includes(id)} onPress={() => void alternar(id)} />
        ))}
      </Box>
      <Text weight="semibold">Seu nome</Text>
      <Input key="ajuste-nome" value={aj.nome} placeholder="Como o Spark te chama" submitLabel="salvar" onSubmit={(v: string) => void mudar($, padrao, 'nome', a => ({ ...a, nome: v.trim().slice(0, 40) }))} />
      <Text weight="semibold">Atalhos ({String(aj.atalhos.length)} de {String(MAX_ATALHOS)})</Text>
      {aj.atalhos.map((t, i) => removivel(`atalho-${i}`, t, () => mudar($, padrao, 'atalhos', a => ({ ...a, atalhos: a.atalhos.filter(x => x !== t) }))))}
      {aj.atalhos.length < MAX_ATALHOS && <Input key={`novo-atalho-${aj.atalhos.length}`} placeholder="Um pedido que você repete sempre" submitLabel="adicionar" onSubmit={(v: string) => void novoAtalho(v)} />}
      <Text weight="semibold">Skills ({String(aj.skills.length)} de {String(MAX_SKILLS)})</Text>
      {aj.skills.map((s, i) => removivel(`skill-${i}`, `/${s}`, () => mudar($, padrao, 'skills', a => ({ ...a, skills: a.skills.filter(x => x !== s) }))))}
      {aj.skills.length < MAX_SKILLS && <Input key={`nova-skill-${aj.skills.length}`} placeholder="Nome da skill, ex.: bom-dia" submitLabel="adicionar" onSubmit={(v: string) => void novaSkill(v)} />}
    </Box>
  )
}
