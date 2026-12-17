// Spark Arcade: os desafios do dia, as faíscas que eles dão e as cores que as faíscas destravam.
// Funções puras: o register.tsx guarda o resultado em $.store e manda ao painel como props.

import type { SparkGameDados, SparkGameDesafio, SparkGameJogo } from '../types'

export type Resultado = {
  jogo: SparkGameJogo
  pontos: number
  ideias?: number
  comboMax?: number
  bugs?: number
  errosIdeia?: number
  nivel?: number
  acertos?: number
  onda?: number
  abates?: number
}

type Modelo = {
  id: string
  jogo: SparkGameJogo
  metas: number[]
  conta: 'max' | 'soma'
  texto: (n: number) => string
  valor: (r: Resultado) => number
}

const MODELOS: Modelo[] = [
  { id: 'e-pontos', jogo: 'enxame', metas: [300, 700, 1400], conta: 'max', texto: n => `Faça ${n} pontos numa partida do Enxame`, valor: r => r.pontos },
  { id: 'e-onda', jogo: 'enxame', metas: [3, 5, 7], conta: 'max', texto: n => `Chegue à onda ${n} do Enxame`, valor: r => r.onda ?? 0 },
  { id: 'e-abates', jogo: 'enxame', metas: [40, 80, 150], conta: 'soma', texto: n => `Derrube ${n} bugs hoje no Enxame`, valor: r => r.abates ?? 0 },
  { id: 'f-pontos', jogo: 'faisca', metas: [15, 25, 40], conta: 'max', texto: n => `Faça ${n} pontos numa partida da Faísca`, valor: r => r.pontos },
  { id: 'f-combo', jogo: 'faisca', metas: [5, 7, 9], conta: 'max', texto: n => `Chegue ao combo x${n} na Faísca`, valor: r => r.comboMax ?? 0 },
  { id: 'f-ideias', jogo: 'faisca', metas: [25, 45, 70], conta: 'soma', texto: n => `Pegue ${n} ideias hoje na Faísca`, valor: r => r.ideias ?? 0 },
  { id: 'b-rodada', jogo: 'bugs', metas: [12, 18, 24], conta: 'max', texto: n => `Esmague ${n} bugs numa rodada`, valor: r => r.bugs ?? 0 },
  {
    id: 'b-limpo',
    jogo: 'bugs',
    metas: [8, 12, 16],
    conta: 'max',
    texto: n => `Esmague ${n} bugs sem clicar numa ideia`,
    valor: r => ((r.errosIdeia ?? 0) > 0 ? 0 : r.bugs ?? 0),
  },
  { id: 'b-total', jogo: 'bugs', metas: [30, 50, 80], conta: 'soma', texto: n => `Esmague ${n} bugs hoje`, valor: r => r.bugs ?? 0 },
  { id: 'c-nivel', jogo: 'constelacao', metas: [5, 7, 9], conta: 'max', texto: n => `Repita uma sequência de ${n} estrelas`, valor: r => r.nivel ?? 0 },
  { id: 'c-acertos', jogo: 'constelacao', metas: [12, 20, 30], conta: 'soma', texto: n => `Acerte ${n} estrelas hoje na Constelação`, valor: r => r.acertos ?? 0 },
]

const JOGOS: SparkGameJogo[] = ['enxame', 'faisca', 'bugs', 'constelacao']

// Cores da faísca: destravadas pelo total de faíscas ganhas (não se gastam).
export const LIMIARES = [0, 30, 80, 150, 250]
// Bônus por cumprir todos os desafios do dia (um por jogo).
export const BONUS_DIA = 20

export const premio = (meta: number, metas: number[]) => 10 + 10 * Math.max(0, metas.indexOf(meta))

// Data local no formato AAAA-MM-DD.
export function hoje(agora = new Date()): string {
  const d = (n: number) => String(n).padStart(2, '0')

  return `${agora.getFullYear()}-${d(agora.getMonth() + 1)}-${d(agora.getDate())}`
}

function semente(texto: string): () => number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619) >>> 0

  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0

    return h / 4294967296
  }
}

// Um desafio por jogo, sorteado pela data: todo mundo tem os mesmos desafios no mesmo dia.
export function desafiosDoDia(dia: string): SparkGameDesafio[] {
  const acaso = semente('spark-arcade:' + dia)

  return JOGOS.map(jogo => {
    const opcoes = MODELOS.filter(m => m.jogo === jogo)
    const m = opcoes[Math.floor(acaso() * opcoes.length)]!
    const meta = m.metas[Math.floor(acaso() * m.metas.length)]!

    return { id: m.id, meta, progresso: 0, feito: false }
  })
}

const modelo = (id: string) => MODELOS.find(m => m.id === id)

export function textoDesafio(d: SparkGameDesafio): string {
  return modelo(d.id)?.texto(d.meta) ?? d.id
}

export function premioDesafio(d: SparkGameDesafio): number {
  const m = modelo(d.id)

  return m ? premio(d.meta, m.metas) : 10
}

export const DADOS_VAZIOS: SparkGameDados = {
  recordes: { enxame: 0, faisca: 0, bugs: 0, constelacao: 0 },
  partidas: 0,
  faiscas: 0,
  cor: 0,
  dia: '',
  desafios: [],
}

const inteiro = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)

// Lê o que estiver guardado (inclusive o formato antigo, { melhor, partidas, ideias }) sem confiar nele.
export function lerDados(v: unknown, antigo?: unknown): SparkGameDados {
  const o = (v ?? {}) as Partial<SparkGameDados>
  const r = (o.recordes ?? {}) as Partial<SparkGameDados['recordes']>
  const velho = (antigo ?? {}) as { melhor?: unknown; partidas?: unknown }
  const desafios = Array.isArray(o.desafios)
    ? o.desafios
        .filter(d => d && typeof d.id === 'string' && modelo(d.id))
        .slice(0, JOGOS.length)
        .map(d => ({ id: d.id, meta: inteiro(d.meta) || 1, progresso: inteiro(d.progresso), feito: d.feito === true }))
    : []

  return {
    recordes: {
      enxame: inteiro(r.enxame),
      faisca: Math.max(inteiro(r.faisca), inteiro(velho.melhor)),
      bugs: inteiro(r.bugs),
      constelacao: inteiro(r.constelacao),
    },
    partidas: Math.max(inteiro(o.partidas), inteiro(velho.partidas)),
    faiscas: inteiro(o.faiscas),
    cor: Math.min(inteiro(o.cor), LIMIARES.length - 1),
    dia: typeof o.dia === 'string' ? o.dia : '',
    desafios,
  }
}

// Troca os desafios quando o dia muda.
export function noDia(d: SparkGameDados, dia: string): SparkGameDados {
  if (d.dia === dia && d.desafios.length === JOGOS.length) return d

  return { ...d, dia, desafios: desafiosDoDia(dia) }
}

export const coresDestravadas = (faiscas: number) => LIMIARES.filter(l => faiscas >= l).length

// Aplica o resultado de uma partida: recorde, desafios, faíscas.
export function aplica(
  antes: SparkGameDados,
  r: Resultado,
  dia: string,
): { dados: SparkGameDados; cumpridos: string[]; ganhou: number; recorde: boolean } {
  const d = noDia(antes, dia)
  const pontos = inteiro(r.pontos)
  const recorde = pontos > d.recordes[r.jogo]
  const cumpridos: string[] = []
  let ganhou = 0
  const desafios = d.desafios.map(x => {
    const m = modelo(x.id)
    if (!m || x.feito || m.jogo !== r.jogo) return x
    const v = inteiro(m.valor(r))
    const progresso = m.conta === 'soma' ? x.progresso + v : Math.max(x.progresso, v)
    const feito = progresso >= x.meta
    if (feito) {
      cumpridos.push(m.texto(x.meta))
      ganhou += premio(x.meta, m.metas)
    }

    return { ...x, progresso: Math.min(progresso, x.meta), feito }
  })
  const todos = desafios.every(x => x.feito) && !d.desafios.every(x => x.feito)
  if (todos) ganhou += BONUS_DIA

  return {
    dados: {
      ...d,
      recordes: { ...d.recordes, [r.jogo]: Math.max(d.recordes[r.jogo], pontos) },
      partidas: d.partidas + 1,
      faiscas: d.faiscas + ganhou,
      desafios,
    },
    cumpridos,
    ganhou,
    recorde,
  }
}
