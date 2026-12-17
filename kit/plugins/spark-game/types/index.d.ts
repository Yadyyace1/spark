export type SparkGameEstado = 'busy' | 'waiting' | 'idle'
export type SparkGameJogo = 'enxame' | 'faisca' | 'bugs' | 'constelacao'
export type SparkGameDesafio = { id: string; meta: number; progresso: number; feito: boolean }
export type SparkGameDados = {
  recordes: { enxame: number; faisca: number; bugs: number; constelacao: number }
  partidas: number
  faiscas: number
  cor: number
  dia: string
  desafios: SparkGameDesafio[]
}

declare module 'claude-code' {
  interface PluginState {
    'spark-game': { estado: SparkGameEstado; dados: Shaped<SparkGameDados>; aberto: boolean }
  }
}
