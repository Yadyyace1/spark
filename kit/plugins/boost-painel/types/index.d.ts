export type Uso = { contexto: number | null; cincoHoras: number | null; semana: number | null; reset5h: string | null }
export type Lembrete = { id: string; texto: string; feito: boolean }
export type Projeto = { caminho: string; nome: string; ultimo: number; vezes: number }
export type Arquivo = { nome: string; tamanho: number; quando: number }
export type Caixa = { pasta: string; arquivos: Arquivo[] }
export type Contagem = { dia: string; conversas: number }
export type Inicio = { mensagens: number; oculto: boolean }
export type TarefaSpark = { id: number; texto: string; para?: string; feita?: string }
/** O que o Spark Agente guarda em ~/.spark: a lista de tarefas e o quanto da memória do negócio está preenchido. */
export type Agente = { ativo: boolean; memoria: 'falta' | 'curta' | 'completa'; preenchidas: number; partes: number; faltam: string[]; arquivo: string; tarefas: TarefaSpark[] }
/** As escolhas da engrenagem. `ocultos` são os ids das partes escondidas (PARTES, em hooks/ajustes.tsx). */
export type Ajustes = { nome: string; atalhos: string[]; skills: string[]; barra: boolean; topo: boolean; ocultos: string[] }
/** Onde a área de edição está aberta. */
export type Editando = 'nao' | 'topo' | 'barra'
export type Aba = 'hoje' | 'comandos' | 'arquivos' | 'visual'

declare module 'claude-code' {
  interface PluginState {
    'boost-painel': {
      uso: Shaped<Uso>
      lembretes: Shaped<Lembrete[]>
      projetos: Shaped<Projeto[]>
      caixa: Shaped<Caixa>
      contagem: Shaped<Contagem>
      inicio: Shaped<Inicio>
      aba: Shaped<Aba>
      agente: Shaped<Agente>
      ajustes: Shaped<Ajustes | null>
      editando: Shaped<Editando>
      iniciado: Shaped<boolean>
    }
  }
}
