// Contas de produção e de automação. Todas saem daqui, nunca "de cabeça".
// Uso: node indicadores.mjs <oee|linha|priorizar> <dados.json>   (ou - para ler da entrada padrão)
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const r = (n, c = 1) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** c) / 10 ** c)
function exigir(o, campos, onde) {
  for (const [c, min] of Object.entries(campos)) if (typeof o?.[c] !== "number" || !Number.isFinite(o[c]) || o[c] < min) throw new Error(`${onde}: "${c}" precisa ser um número a partir de ${min}.`)
}

// Confere um período de máquina e devolve os tempos dele, em minutos.
function periodo(d, onde) {
  exigir(d, { turno_min: 0, paradas_planejadas_min: 0, paradas_min: 0, ciclo_ideal_s: 0, produzidas: 0, refugo: 0 }, onde)
  const planejado = d.turno_min - d.paradas_planejadas_min, rodando = planejado - d.paradas_min
  if (planejado <= 0) throw new Error(`${onde}: o tempo planejado ficou zerado. Confira o turno e as paradas planejadas.`)
  if (rodando <= 0) throw new Error(`${onde}: as paradas são maiores que o tempo planejado.`)
  if (d.ciclo_ideal_s <= 0) throw new Error(`${onde}: o ciclo ideal precisa ser maior que zero.`)
  if (d.produzidas <= 0) throw new Error(`${onde}: sem peças produzidas não há OEE para calcular.`)
  if (d.refugo > d.produzidas) throw new Error(`${onde}: há mais refugo que peças produzidas.`)
  return { planejado, rodando, paradas: d.paradas_min, produtivo: (d.produzidas * d.ciclo_ideal_s) / 60, perdido: (d.refugo * d.ciclo_ideal_s) / 60, produzidas: d.produzidas, boas: d.produzidas - d.refugo }
}

// Junta períodos somando os tempos. A média simples dos OEEs daria outro número, errado.
function resumir(lista) {
  const t = {}
  for (const x of lista) for (const [k, v] of Object.entries(x)) t[k] = (t[k] ?? 0) + v
  const disp = t.rodando / t.planejado, des = t.produtivo / t.rodando, qual = (t.produtivo - t.perdido) / t.produtivo, ciclo = t.produtivo / t.produzidas, avisos = []
  const perdas = [
    { perda: "Paradas (disponibilidade)", minutos: t.paradas },
    { perda: "Ritmo e pequenas paradas (desempenho)", minutos: Math.max(0, t.rodando - t.produtivo) },
    { perda: "Refugo e retrabalho (qualidade)", minutos: t.perdido },
  ].map((x) => ({ perda: x.perda, minutos: r(x.minutos), pecas_equivalentes: Math.round(x.minutos / ciclo) })).sort((a, b) => b.minutos - a.minutos)
  if (des > 1) avisos.push("O desempenho passou de 100%: o ciclo ideal informado está lento demais, ou a contagem de peças ou o tempo parado está errado. Confira antes de usar este número.")
  if (perdas[0].minutos > 0 && perdas[1].minutos >= perdas[0].minutos * 0.9) avisos.push(`As duas maiores perdas estão quase empatadas (${perdas[0].perda} e ${perdas[1].perda}): um erro pequeno na medição troca a ordem.`)
  return { tempo_planejado_min: r(t.planejado), tempo_rodando_min: r(t.rodando), disponibilidade_pct: r(100 * disp), desempenho_pct: r(100 * des), qualidade_pct: r(100 * qual), oee_pct: r(100 * disp * des * qual), pecas_boas: t.boas, maior_perda: perdas[0].perda, perdas, avisos }
}

// OEE = disponibilidade × desempenho × qualidade. Um período, ou vários em "periodos" (o que for igual em todos fica fora da lista).
export function oee(d) {
  if (d?.periodos == null) return resumir([periodo(d, "OEE")])
  if (!Array.isArray(d.periodos) || !d.periodos.length) throw new Error("OEE: informe a lista de períodos.")
  const { periodos, ...comum } = d, dentro = [], fora = []
  periodos.forEach((p, i) => {
    const nome = p?.nome ?? `Período ${i + 1}`
    try {
      const x = periodo({ ...comum, ...p }, nome)
      if (x.produtivo > x.rodando) throw new Error(`${nome}: desempenho de ${Math.round((100 * x.produtivo) / x.rodando)}%, impossível. Confira a contagem, as paradas e o ciclo ideal.`)
      dentro.push({ nome, grupo: p.grupo, x })
    } catch (e) { fora.push({ nome, motivo: e.message }) }
  })
  if (!dentro.length) throw new Error(`OEE: nenhum período com dados válidos. ${fora.map((f) => f.motivo).join(" ")}`)
  const total = resumir(dentro.map((p) => p.x)), nomes = [...new Set(dentro.map((p) => p.grupo).filter((g) => g != null))]
  if (fora.length) total.avisos.push(`${fora.length} de ${periodos.length} períodos ficaram fora da conta, com o motivo em "fora". Corrija na origem; não complete por chute.`)
  const lista = dentro.map((p) => { const { oee_pct, maior_perda } = resumir([p.x]); return { nome: p.nome, oee_pct, maior_perda } }).sort((a, b) => a.oee_pct - b.oee_pct)
  return { ...total, periodos_usados: dentro.length, pior_periodo: lista[0], por_grupo: nomes.map((g) => { const { avisos, perdas, ...x } = resumir(dentro.filter((p) => p.grupo === g).map((p) => p.x)); return { grupo: g, ...x } }), periodos: lista, fora }
}

// Takt, gargalo, capacidade e balanceamento. Com pecas_em_processo, também o tempo de travessia (lei de Little).
export function linha(d) {
  exigir(d, { tempo_disponivel_min: 0, demanda: 0 }, "Linha")
  if (d.tempo_disponivel_min <= 0 || d.demanda <= 0) throw new Error("Linha: o tempo disponível e a demanda precisam ser maiores que zero.")
  if (!Array.isArray(d.postos) || !d.postos.length) throw new Error("Linha: informe os postos.")
  const segundos = d.tempo_disponivel_min * 60, takt = segundos / d.demanda
  const postos = d.postos.map((p, i) => {
    const onde = `Posto ${p?.nome ?? i + 1}`, recursos = p?.recursos ?? 1, efic = p?.eficiencia_pct ?? 100
    exigir(p, { ciclo_s: 0 }, onde)
    if (p.ciclo_s <= 0) throw new Error(`${onde}: o ciclo precisa ser maior que zero.`)
    if (!Number.isInteger(recursos) || recursos < 1) throw new Error(`${onde}: "recursos" é a quantidade de máquinas ou pessoas iguais, a partir de 1.`)
    if (!(efic > 0 && efic <= 100)) throw new Error(`${onde}: "eficiencia_pct" vai de 1 a 100.`)
    const efetivo = p.ciclo_s / recursos / (efic / 100)
    return { nome: p.nome ?? `Posto ${i + 1}`, ciclo_s: p.ciclo_s, recursos, ciclo_efetivo_s: r(efetivo), capacidade: Math.floor(segundos / efetivo + 1e-9), ocupacao_pct: r((100 * efetivo) / takt), atende: efetivo <= takt + 1e-9, _e: efetivo }
  })
  const maior = Math.max(...postos.map((p) => p._e)), gargalos = postos.filter((p) => p._e >= maior - 1e-9)
  const conteudo = d.postos.reduce((s, p) => s + p.ciclo_s, 0), recursos = postos.reduce((s, p) => s + p.recursos, 0), capacidade = Math.min(...postos.map((p) => p.capacidade))
  const avisos = []
  if (d.postos.some((p) => p.eficiencia_pct == null)) avisos.push("Há postos sem eficiência medida: a conta usou 100% neles, então a capacidade real tende a ser menor.")
  if (gargalos.length > 1) avisos.push("Há mais de um posto empatado como gargalo.")
  let travessia = null
  if (d.pecas_em_processo != null) {
    exigir(d, { pecas_em_processo: 0 }, "Linha")
    const saida = Math.min(capacidade, d.demanda)
    travessia = saida > 0 ? { periodos: r(d.pecas_em_processo / saida, 2), explicacao: "peças em processo ÷ peças que saem por período (lei de Little)" } : null
  }
  return {
    takt_s: r(takt), gargalo: gargalos.map((p) => p.nome), capacidade_da_linha: capacidade, demanda: d.demanda, atende_a_demanda: capacidade >= d.demanda, falta: Math.max(0, d.demanda - capacidade),
    conteudo_de_trabalho_s: r(conteudo), minimo_teorico_de_recursos: Math.ceil(conteudo / takt - 1e-9), recursos_hoje: recursos, balanceamento_pct: r((100 * conteudo) / (recursos * maior)),
    postos: postos.map(({ _e, ...p }) => p), travessia, avisos,
  }
}

// Fila de automação: economia mensal, retorno e nota. A conta conservadora usa metade da economia.
export function priorizar(d) {
  const lista = Array.isArray(d) ? d : d?.oportunidades
  if (!Array.isArray(lista) || !lista.length) throw new Error("Priorizar: informe a lista de oportunidades.")
  const itens = lista.map((o, i) => {
    const onde = o?.nome ?? `Oportunidade ${i + 1}`
    exigir(o, { vezes_mes: 0, minutos_por_vez: 0, custo_hora: 0, parte_automatizavel_pct: 0, esforco: 1, risco: 1, custo_implantacao: 0 }, onde)
    if (o.parte_automatizavel_pct > 100) throw new Error(`${onde}: "parte_automatizavel_pct" vai de 0 a 100.`)
    for (const c of ["esforco", "risco"]) if (o[c] > 5) throw new Error(`${onde}: "${c}" vai de 1 (baixo) a 5 (alto).`)
    const opc = { custo_mensal: o.custo_mensal ?? 0, erros_mes: o.erros_mes ?? 0, custo_por_erro: o.custo_por_erro ?? 0, erros_evitados_pct: o.erros_evitados_pct ?? 0 }
    exigir(opc, { custo_mensal: 0, erros_mes: 0, custo_por_erro: 0, erros_evitados_pct: 0 }, onde)
    if (opc.erros_evitados_pct > 100) throw new Error(`${onde}: "erros_evitados_pct" vai de 0 a 100.`)
    const horas = ((o.vezes_mes * o.minutos_por_vez) / 60) * (o.parte_automatizavel_pct / 100)
    const erros = opc.erros_mes * opc.custo_por_erro * (opc.erros_evitados_pct / 100), bruto = horas * o.custo_hora + erros
    const cenario = (f) => { const liq = bruto * f - opc.custo_mensal; return { ganho_liquido_mes: r(liq, 2), retorno_meses: liq > 0 ? r(o.custo_implantacao / liq) : null } }
    return { nome: onde, horas_liberadas_mes: r(horas), ganho_com_erros_mes: r(erros, 2), previsto: cenario(1), conservador: cenario(0.5), esforco: o.esforco, risco: o.risco, _g: bruto - opc.custo_mensal, _c: bruto * 0.5 - opc.custo_mensal }
  })
  const maior = Math.max(...itens.map((x) => x._g), 0)
  for (const x of itens) {
    // Ganho vale 50 pontos, facilidade 30 e segurança 20.
    x.nota = Math.round((maior > 0 ? 50 * Math.max(0, x._g / maior) : 0) + (30 * (5 - x.esforco)) / 4 + (20 * (5 - x.risco)) / 4)
    const alto = maior > 0 && x._g >= maior * 0.4
    x.decisao = x._g <= 0 ? "Não fazer: custa mais do que devolve" : x.risco >= 4 ? "Só com projeto próprio e responsável técnico ou jurídico" : alto && x.esforco <= 3 ? "Fazer primeiro" : alto ? "Planejar: vale, mas é um projeto grande" : x.esforco <= 2 ? "Encaixar: pequeno e fácil" : "Deixar para depois"
    if (x._g > 0 && x._c <= 0) x.alerta = "Se a economia for metade do previsto, não se paga. Medir melhor antes de fechar."
  }
  itens.sort((a, b) => (a._g <= 0) - (b._g <= 0) || b.nota - a.nota)
  const avisos = ["Hora liberada só vira dinheiro quando a pessoa faz outra coisa que vale, quando se evita hora extra ou quando se deixa de contratar. Combine isso com o cliente antes de prometer economia."]
  return { oportunidades: itens.map(({ _g, _c, ...x }, i) => ({ ordem: i + 1, ...x })), horas_liberadas_total_mes: r(itens.filter((x) => x._g > 0).reduce((s, x) => s + x.horas_liberadas_mes, 0)), avisos }
}

const CONTAS = { oee, linha, priorizar }
function principal() {
  const [conta, arquivo] = process.argv.slice(2)
  if (!Object.hasOwn(CONTAS, conta ?? "") || !arquivo) { console.error("Uso: node indicadores.mjs <oee|linha|priorizar> <dados.json | ->"); process.exit(2) }
  try { console.log(JSON.stringify(CONTAS[conta](JSON.parse(readFileSync(arquivo === "-" ? 0 : arquivo, "utf8").replace(/^\uFEFF/, ""))), null, 2)) } catch (e) { console.error(e.message); process.exit(1) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) principal()
