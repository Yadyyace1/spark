// Desenha o mapa de um processo a partir de um JSON.
// Uso: node mapa.mjs <processo.json> [pasta de saída]
// Gera <nome>.html (mapa em raias, tema escuro, abre em qualquer navegador) e <nome>.bpmn (BPMN 2.0, abre no Bizagi, no Camunda e no bpmn.io).
// Nunca sobrescreve: se o arquivo existe, cria -v02, -v03...
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

export const TIPOS = ["inicio", "tarefa", "decisao", "espera", "fim"]
export const QUEM = { pessoa: "Pessoa", sistema: "Sistema", agente: "Agente de IA", aprovacao: "Aprovação humana", maquina: "Máquina" }
// De onde veio o tempo. "suposto" aparece tracejado no mapa e entra em "Falta confirmar".
export const ORIGENS = { medido: "medido", informado: "informado", suposto: "suposto" }
const COR = { pessoa: "#6ea8fe", sistema: "#5ad1a5", agente: "#c39bff", aprovacao: "#ffcb6b", maquina: "#9aa7b8" }

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0)
const xml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")

export function conferir(p) {
  const erros = [], avisos = []
  if (!p || typeof p !== "object") return { erros: ["O arquivo não tem um processo."], avisos }
  const raias = Array.isArray(p.raias) ? p.raias : [], passos = Array.isArray(p.passos) ? p.passos : [], ligacoes = Array.isArray(p.ligacoes) ? p.ligacoes : []
  if (!p.nome) erros.push("Falta o nome do processo.")
  if (!raias.length) erros.push("Falta pelo menos uma raia (quem faz).")
  if (!passos.length) erros.push("Falta pelo menos um passo.")
  const idsRaia = new Set(), ids = new Set()
  for (const r of raias) { if (!r.id) erros.push("Há uma raia sem id."); if (idsRaia.has(r.id)) erros.push(`Raia repetida: ${r.id}.`); idsRaia.add(r.id) }
  for (const s of passos) {
    if (!s.id) { erros.push("Há um passo sem id."); continue }
    if (ids.has(s.id)) erros.push(`Passo repetido: ${s.id}.`)
    ids.add(s.id)
    if (!TIPOS.includes(s.tipo)) erros.push(`Passo ${s.id}: tipo "${s.tipo}" não existe (use ${TIPOS.join(", ")}).`)
    if (!idsRaia.has(s.raia)) erros.push(`Passo ${s.id}: a raia "${s.raia}" não existe.`)
    if (s.quem && !Object.hasOwn(QUEM, s.quem)) erros.push(`Passo ${s.id}: quem "${s.quem}" não existe (use ${Object.keys(QUEM).join(", ")}).`)
    if (s.origem != null && !Object.hasOwn(ORIGENS, s.origem)) erros.push(`Passo ${s.id}: origem "${s.origem}" não existe (use ${Object.keys(ORIGENS).join(", ")}).`)
    if (s.minimo != null && typeof s.minimo !== "boolean") erros.push(`Passo ${s.id}: minimo precisa ser true ou false.`)
    for (const c of ["tempo_min", "espera_min"]) if (s[c] != null && !(Number.isFinite(s[c]) && s[c] >= 0)) erros.push(`Passo ${s.id}: ${c} precisa ser um número a partir de 0.`)
  }
  const semTempo = passos.filter((s) => s.tipo === "tarefa" && s.tempo_min == null).map((s) => s.nome ?? s.id)
  if (semTempo.length) avisos.push(`Tempo a medir em: ${semTempo.join("; ")}.`)
  const nomes = (lista) => lista.map((s) => s.nome ?? s.id).join("; ")
  const supostos = passos.filter((s) => s.origem === "suposto"), semOrigem = passos.filter((s) => (s.tempo_min != null || s.espera_min != null) && !s.origem)
  if (supostos.length) avisos.push(`Suposto, ninguém confirmou: ${nomes(supostos)}.`)
  if (semOrigem.length) avisos.push(`Tempo sem origem (medido, informado ou suposto): ${nomes(semOrigem)}.`)
  for (const s of passos) {
    const i = String(s.nota ?? "").search(/confirmar:/i)
    if (i >= 0) avisos.push(`${s.nome ?? s.id}: ${s.nota.slice(i + 10).trim()}`)
  }
  for (const l of ligacoes) for (const lado of ["de", "para"]) if (!ids.has(l[lado])) erros.push(`Ligação ${l.de} → ${l.para}: o passo "${l[lado]}" não existe.`)
  if (erros.length) return { erros, avisos }
  const sai = (id) => ligacoes.filter((l) => l.de === id), entra = (id) => ligacoes.filter((l) => l.para === id)
  if (!passos.some((s) => s.tipo === "inicio")) erros.push("Falta o passo de início.")
  if (!passos.some((s) => s.tipo === "fim")) erros.push("Falta o passo de fim.")
  for (const s of passos) {
    const nome = s.nome ?? s.id
    if (s.tipo !== "fim" && !sai(s.id).length) erros.push(`"${nome}" não leva a lugar nenhum: ligue ao próximo passo ou a um fim.`)
    if (s.tipo === "fim" && sai(s.id).length) erros.push(`"${nome}" é um fim e não pode ter saída.`)
    if (s.tipo !== "inicio" && !entra(s.id).length) erros.push(`Nada chega em "${nome}".`)
    if (s.tipo === "inicio" && entra(s.id).length) erros.push(`"${nome}" é um início e não pode ter entrada.`)
    if (s.tipo === "decisao") {
      if (sai(s.id).length < 2) erros.push(`A decisão "${nome}" precisa de duas saídas ou mais.`)
      if (sai(s.id).some((l) => !l.rotulo)) avisos.push(`A decisão "${nome}" tem saída sem rótulo (ex.: Sim, Não).`)
    } else if (sai(s.id).length > 1) avisos.push(`"${nome}" tem mais de uma saída sem ser decisão: vira trabalho em paralelo.`)
  }
  return { erros, avisos }
}

// Separa as voltas (retrabalho) e dá a cada passo uma coluna: a maior distância desde o início.
export function ordenar(p) {
  const saidas = new Map(p.passos.map((s) => [s.id, []]))
  p.ligacoes.forEach((l, i) => saidas.get(l.de).push(i))
  const estado = new Map(), voltas = new Set(), ordem = []
  const visitar = (raiz) => {
    if (estado.has(raiz)) return
    estado.set(raiz, 1)
    const pilha = [[raiz, 0]]
    while (pilha.length) {
      const topo = pilha[pilha.length - 1], lista = saidas.get(topo[0])
      if (topo[1] >= lista.length) { estado.set(topo[0], 2); ordem.push(topo[0]); pilha.pop(); continue }
      const i = lista[topo[1]++], alvo = p.ligacoes[i].para
      if (estado.get(alvo) === 1) voltas.add(i)
      else if (!estado.has(alvo)) { estado.set(alvo, 1); pilha.push([alvo, 0]) }
    }
  }
  p.passos.filter((s) => s.tipo === "inicio").forEach((s) => visitar(s.id))
  p.passos.forEach((s) => visitar(s.id))
  ordem.reverse()
  const coluna = new Map(p.passos.map((s) => [s.id, 0]))
  for (const id of ordem) for (const i of saidas.get(id)) if (!voltas.has(i)) coluna.set(p.ligacoes[i].para, Math.max(coluna.get(p.ligacoes[i].para), coluna.get(id) + 1))
  return { coluna, voltas, ordem, saidas }
}

export function medir(p) {
  const { voltas, ordem, saidas } = ordenar(p), porId = new Map(p.passos.map((s) => [s.id, s]))
  // Caminho mais demorado, sem contar as voltas.
  const total = new Map(p.passos.map((s) => [s.id, num(s.tempo_min) + num(s.espera_min)])), anterior = new Map()
  for (const id of ordem) for (const i of saidas.get(id)) if (!voltas.has(i)) {
    const alvo = p.ligacoes[i].para, t = total.get(id) + num(porId.get(alvo).tempo_min) + num(porId.get(alvo).espera_min)
    if (!anterior.has(alvo) || t > total.get(alvo)) { total.set(alvo, t); anterior.set(alvo, id) }
  }
  const fins = p.passos.filter((s) => s.tipo === "fim").sort((a, b) => total.get(b.id) - total.get(a.id))
  const caminho = []
  for (let id = fins[0]?.id; id; id = anterior.get(id)) caminho.unshift(id)
  const noCaminho = caminho.map((id) => porId.get(id))
  const trabalho = noCaminho.reduce((s, x) => s + num(x.tempo_min), 0), espera = noCaminho.reduce((s, x) => s + num(x.espera_min), 0)
  const tarefas = p.passos.filter((s) => s.tipo === "tarefa")
  return {
    caminho,
    trabalho_min: trabalho,
    espera_min: espera,
    total_min: trabalho + espera,
    trabalho_pct: trabalho + espera ? (100 * trabalho) / (trabalho + espera) : null,
    passagens: p.ligacoes.filter((l) => porId.get(l.de).raia !== porId.get(l.para).raia).length,
    voltas: voltas.size,
    tarefas: tarefas.length,
    feitas_por_pessoa: tarefas.filter((s) => (s.quem ?? "pessoa") === "pessoa").length,
    sem_tempo: tarefas.filter((s) => s.tempo_min == null).length,
    minimo: noCaminho.some((s) => s.minimo),
    problemas: p.passos.filter((s) => s.problema).length,
  }
}

const COL = 200, CAIXA = 148, ALT = 74, LINHA = 118, TITULO = 44, MARGEM = 26
export function posicionar(p) {
  const { coluna, voltas } = ordenar(p)
  const pos = new Map(), raias = []
  let y = 0
  for (const r of p.raias) {
    const usados = new Map()
    let linhas = 1
    for (const s of p.passos.filter((x) => x.raia === r.id)) {
      const c = coluna.get(s.id), n = usados.get(c) ?? 0
      usados.set(c, n + 1); linhas = Math.max(linhas, n + 1)
      const w = s.tipo === "tarefa" ? CAIXA : s.tipo === "decisao" ? 56 : 40, h = s.tipo === "tarefa" ? ALT : s.tipo === "decisao" ? 56 : 40
      const cx = TITULO + MARGEM + c * COL + CAIXA / 2, cy = y + n * LINHA + LINHA / 2
      pos.set(s.id, { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy, coluna: c, topo: y + n * LINHA })
    }
    raias.push({ ...r, y, h: linhas * LINHA })
    y += linhas * LINHA
  }
  const largura = TITULO + MARGEM * 2 + (Math.max(...coluna.values()) + 1) * COL
  // Linhas em ângulo reto. As longas e as voltas correm pelo corredor entre as fileiras, para não passar por cima das caixas.
  const usoCorredor = new Map(), usoVao = new Map()
  const desvio = (mapa, chave, passo, max) => { const n = mapa.get(chave) ?? 0; mapa.set(chave, n + 1); return Math.min(n * passo, max) }
  const linhas = p.ligacoes.map((l, i) => {
    const a = pos.get(l.de), b = pos.get(l.para), ini = [a.x + a.w, a.cy], fim = [b.x, b.cy], volta = voltas.has(i)
    const vaoB = b.cx - CAIXA / 2 - 12 - desvio(usoVao, `${b.coluna}`, 5, 25)
    if (!volta && b.coluna === a.coluna + 1) return { l, volta, pontos: a.cy === b.cy ? [ini, fim] : [ini, [vaoB, a.cy], [vaoB, b.cy], fim] }
    const fila = volta ? a : b, corredor = fila.topo + (volta ? LINHA - 6 : 6)
    const yc = corredor + (volta ? -1 : 1) * desvio(usoCorredor, `${corredor}`, 5, 12)
    const vaoA = a.cx + CAIXA / 2 + 10
    return { l, volta, pontos: [ini, [vaoA, a.cy], [vaoA, yc], [vaoB, yc], [vaoB, b.cy], fim] }
  })
  return { pos, raias, linhas, largura, altura: y }
}

export const tempo = (m) => {
  if (m == null) return "sem medição"
  if (m < 60) return `${Math.round(m * 10) / 10} min`.replace(".", ",")
  const h = m / 60
  return h < 48 ? `${Math.round(h * 10) / 10} h`.replace(".", ",") : `${Math.round((h / 24) * 10) / 10} dias`.replace(".", ",")
}

const quebrar = (t, max, linhas) => {
  const out = [""]
  for (const w of String(t ?? "").split(/\s+/)) {
    if ((out[out.length - 1] + " " + w).trim().length <= max) out[out.length - 1] = (out[out.length - 1] + " " + w).trim()
    else out.push(w)
  }
  const cheias = out.filter(Boolean)
  if (cheias.length > linhas) { cheias.length = linhas; cheias[linhas - 1] = cheias[linhas - 1].slice(0, max - 1) + "…" }
  return cheias.map((x) => (x.length > max ? x.slice(0, max - 1) + "…" : x))
}

export function html(p) {
  const { pos, raias, linhas, largura, altura } = posicionar(p), m = medir(p), { avisos } = conferir(p)
  const texto = (x, y, ls, extra = "") => ls.map((t, i) => `<text x="${x}" y="${y + i * 14}" ${extra}>${xml(t)}</text>`).join("")
  let s = ""
  raias.forEach((r, i) => {
    s += `<rect x="0" y="${r.y}" width="${largura}" height="${r.h}" fill="${i % 2 ? "#131a26" : "#101621"}" stroke="#263145"/><rect x="0" y="${r.y}" width="${TITULO - 10}" height="${r.h}" fill="#1a2334"/>`
    s += `<text transform="translate(${(TITULO - 10) / 2 + 4} ${r.y + r.h / 2}) rotate(-90)" text-anchor="middle" class="raia">${xml(quebrar(r.nome ?? r.id, Math.floor(r.h / 8), 1)[0])}</text>`
  })
  const saidas = new Map()
  for (const { l, volta, pontos } of linhas) {
    s += `<polyline points="${pontos.map((q) => q.join(",")).join(" ")}" fill="none" stroke="${volta ? "#ff8a7a" : "#6b7a93"}" stroke-width="1.6" ${volta ? 'stroke-dasharray="5 4"' : ""} marker-end="url(#${volta ? "sv" : "s"})"/>`
    if (l.rotulo) {
      // Linha reta: rótulo em cima dela. Linha que dobra: ao lado do trecho vertical, uma altura para cada saída.
      const [x0, y0] = pontos[0], sobe = pontos.length > 2 && pontos[2][1] < y0, chave = `${l.de}${sobe}`, n = saidas.get(chave) ?? 0
      const [x, y, lado] = pontos.length === 2 ? [x0 + 5, y0 - 6, "start"] : [pontos[1][0] - 5, y0 + (sobe ? -22 - n * 14 : 16 + n * 14), "end"]
      if (pontos.length > 2) saidas.set(chave, n + 1)
      s += `<text x="${x}" y="${y}" text-anchor="${lado}" class="rotulo">${xml(quebrar(l.rotulo, 18, 1)[0])}</text>`
    }
  }
  for (const x of p.passos) {
    const q = pos.get(x.id), quem = x.quem ?? "pessoa", cor = COR[quem]
    const dica = [x.nome ?? x.id, x.tipo === "tarefa" ? QUEM[quem] : "", x.sistema ? `Usa: ${x.sistema}` : "", x.tempo_min != null ? `Trabalho: ${tempo(x.tempo_min)}` : "", x.espera_min ? `Espera antes: ${tempo(x.espera_min)}` : "", x.origem ? `Origem: ${ORIGENS[x.origem]}` : "", x.problema ? `Problema: ${x.problema}` : "", x.nota ?? ""].filter(Boolean).join("\n")
    const min = x.minimo ? "≥ " : ""
    s += `<g><title>${xml(dica)}</title>`
    if (x.tipo === "tarefa") {
      s += `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" rx="9" fill="#1b2536" stroke="${cor}" stroke-width="1.6"${x.origem === "suposto" ? ' stroke-dasharray="6 4"' : ""}/><rect x="${q.x}" y="${q.y + 9}" width="4" height="${q.h - 18}" fill="${cor}"/>`
      s += texto(q.x + 13, q.y + 19, quebrar(x.nome ?? x.id, 19, 3), 'class="nome"')
      const linha = `${x.tempo_min == null ? "a medir" : min + tempo(x.tempo_min)}${x.espera_min ? ` · espera ${min}${tempo(x.espera_min)}` : ""}`
      s += `<text x="${q.x + 13}" y="${q.y + q.h - 8}" class="tempo"${linha.length > 24 ? ' textLength="128" lengthAdjust="spacingAndGlyphs"' : ""}>${xml(linha)}</text>`
    } else {
      if (x.tipo === "decisao") s += `<path d="M${q.cx} ${q.y} L${q.x + q.w} ${q.cy} L${q.cx} ${q.y + q.h} L${q.x} ${q.cy} Z" fill="#2a2415" stroke="#ffcb6b" stroke-width="1.6"/><text x="${q.cx}" y="${q.cy + 6}" text-anchor="middle" fill="#ffcb6b" font-size="17">?</text>`
      else s += `<circle cx="${q.cx}" cy="${q.cy}" r="20" fill="#1b2536" stroke="${x.tipo === "inicio" ? "#5ad1a5" : x.tipo === "fim" ? "#ff8a7a" : "#9aa7b8"}" stroke-width="${x.tipo === "fim" ? 4 : 2}"/>${x.tipo === "espera" ? `<path d="M${q.cx} ${q.cy - 10} V${q.cy} L${q.cx + 7} ${q.cy + 5}" fill="none" stroke="#9aa7b8" stroke-width="2"/>` : ""}`
      s += texto(q.cx, q.y + q.h + 13, [...quebrar(x.nome ?? "", 25, 2), ...(x.tipo === "espera" && x.espera_min ? [min + tempo(x.espera_min)] : [])], 'class="fora" text-anchor="middle"')
    }
    if (x.problema) s += `<circle cx="${q.x + q.w - 3}" cy="${q.y + 3}" r="9" fill="#ff5d5d"/><text x="${q.x + q.w - 3}" y="${q.y + 7}" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">!</text>`
    s += "</g>"
  }
  const cartao = (v, t) => `<div class="c"><b>${xml(v)}</b><span>${xml(t)}</span></div>`
  // Sem nenhuma medição não há total; com medição pela metade, o total é um mínimo.
  const medido = (v) => (m.total_min === 0 ? "a medir" : `${m.sem_tempo || m.minimo ? "≥ " : ""}${tempo(v)}`)
  const probs = p.passos.filter((x) => x.problema)
  const origens = Object.keys(ORIGENS).map((k) => [k, p.passos.filter((x) => x.origem === k && (x.tempo_min != null || x.espera_min != null)).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${ORIGENS[k]}${n > 1 ? "s" : ""}`).join(", ")
  const usados = Object.keys(QUEM).filter((k) => p.passos.some((x) => x.tipo === "tarefa" && (x.quem ?? "pessoa") === k))
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${xml(p.nome)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b0f17;color:#e6ecf5;font:15px/1.5 system-ui,"Segoe UI",sans-serif;padding:28px clamp(16px,4vw,48px)}h1{margin:0 0 2px;font-size:26px}h2{font-size:17px;margin:28px 0 8px}.sub{color:#93a1b8;margin:0 0 18px}
.cs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px}.c{background:#121927;border:1px solid #232e42;border-radius:12px;padding:12px 14px}.c b{display:block;font-size:21px}.c span{color:#93a1b8;font-size:13px}
.m{overflow:auto;border:1px solid #232e42;border-radius:12px;background:#101621}svg{display:block}.nome{fill:#eef3fb;font-size:12.5px;font-weight:600}.tempo,.fora,.rotulo{fill:#a9b6ca;font-size:11px}.rotulo{fill:#ffcb6b;paint-order:stroke;stroke:#101621;stroke-width:3px}.raia{fill:#cfd9ea;font-size:12.5px;font-weight:600}
.leg{display:flex;flex-wrap:wrap;gap:6px 18px;color:#93a1b8;font-size:13px;margin:12px 0}.leg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px}li{margin:4px 0}
@media print{body{background:#fff;color:#111;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>
<h1>${xml(p.nome)}</h1><p class="sub">${xml(p.versao === "futuro" ? "Como vai ficar" : "Como é hoje")}${p.data ? ` · ${xml(p.data)}` : ""}</p>
<div class="cs">${cartao(medido(m.total_min), "do começo ao fim, no caminho mais demorado")}${cartao(medido(m.trabalho_min), "de trabalho de verdade")}${cartao(medido(m.espera_min), "parado, esperando")}${cartao(m.trabalho_pct == null || m.sem_tempo ? "a medir" : `${Math.round(m.trabalho_pct)}%`, "do tempo é trabalho")}${cartao(String(m.passagens), "passagens de uma área para outra")}${cartao(`${m.feitas_por_pessoa} de ${m.tarefas}`, "tarefas feitas à mão")}</div>
<div class="m"><svg width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Mapa do processo ${xml(p.nome)}"><defs><marker id="s" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#6b7a93"/></marker><marker id="sv" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#ff8a7a"/></marker></defs>${s}</svg></div>
<div class="leg">${usados.map((k) => `<span><i style="background:${COR[k]}"></i>${QUEM[k]}</span>`).join("")}${m.voltas ? '<span><i style="background:#ff8a7a"></i>Volta (retrabalho)</span>' : ""}${probs.length ? '<span><i style="background:#ff5d5d;border-radius:50%"></i>Problema anotado</span>' : ""}${origens ? `<span>Tempos: ${origens}</span>` : ""}</div>
${probs.length ? `<h2>Problemas encontrados</h2><ul>${probs.map((x) => `<li><b>${xml(x.nome ?? x.id)}:</b> ${xml(x.problema)}</li>`).join("")}</ul>` : ""}
${avisos.length ? `<h2>Falta confirmar</h2><ul>${avisos.map((a) => `<li>${xml(a)}</li>`).join("")}</ul>` : ""}
</body></html>
`
}

export function bpmn(p) {
  const { pos, raias, linhas, largura, altura } = posicionar(p)
  const id = new Map(p.passos.map((s, i) => [s.id, `Passo_${i + 1}`])), r1 = (n) => Math.round(n * 10) / 10
  const no = (s) => {
    const entra = p.ligacoes.map((l, i) => (l.para === s.id ? `<bpmn:incoming>Fluxo_${i + 1}</bpmn:incoming>` : "")).join(""), sai = p.ligacoes.map((l, i) => (l.de === s.id ? `<bpmn:outgoing>Fluxo_${i + 1}</bpmn:outgoing>` : "")).join("")
    const doc = [s.sistema && `Usa: ${s.sistema}`, s.tempo_min != null && `Trabalho: ${tempo(s.tempo_min)}`, s.espera_min && `Espera antes: ${tempo(s.espera_min)}`, s.origem && `Origem: ${ORIGENS[s.origem]}`, s.problema && `Problema: ${s.problema}`, s.nota].filter(Boolean).join("; ")
    const tag = s.tipo === "inicio" ? "startEvent" : s.tipo === "fim" ? "endEvent" : s.tipo === "decisao" ? "exclusiveGateway" : s.tipo === "espera" ? "intermediateCatchEvent" : { sistema: "serviceTask", agente: "serviceTask", maquina: "task" }[s.quem] ?? "userTask"
    const evento = s.tipo === "espera" ? `<bpmn:timerEventDefinition id="${id.get(s.id)}_timer"/>` : ""
    return `<bpmn:${tag} id="${id.get(s.id)}" name="${xml(s.nome ?? "")}">${doc ? `<bpmn:documentation>${xml(doc)}</bpmn:documentation>` : ""}${entra}${sai}${evento}</bpmn:${tag}>`
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definicoes_1" targetNamespace="https://spark-claude.vercel.app/processos">
<bpmn:collaboration id="Colaboracao_1"><bpmn:participant id="Piscina_1" name="${xml(p.nome)}" processRef="Processo_1"/></bpmn:collaboration>
<bpmn:process id="Processo_1" name="${xml(p.nome)}" isExecutable="false">
<bpmn:laneSet id="Raias_1">${raias.map((r, i) => `<bpmn:lane id="Raia_${i + 1}" name="${xml(r.nome ?? r.id)}">${p.passos.filter((s) => s.raia === r.id).map((s) => `<bpmn:flowNodeRef>${id.get(s.id)}</bpmn:flowNodeRef>`).join("")}</bpmn:lane>`).join("")}</bpmn:laneSet>
${p.passos.map(no).join("\n")}
${p.ligacoes.map((l, i) => `<bpmn:sequenceFlow id="Fluxo_${i + 1}"${l.rotulo ? ` name="${xml(l.rotulo)}"` : ""} sourceRef="${id.get(l.de)}" targetRef="${id.get(l.para)}"/>`).join("\n")}
</bpmn:process>
<bpmndi:BPMNDiagram id="Diagrama_1"><bpmndi:BPMNPlane id="Plano_1" bpmnElement="Colaboracao_1">
<bpmndi:BPMNShape id="Piscina_1_di" bpmnElement="Piscina_1" isHorizontal="true"><dc:Bounds x="-30" y="0" width="${largura + 30}" height="${altura}"/></bpmndi:BPMNShape>
${raias.map((r, i) => `<bpmndi:BPMNShape id="Raia_${i + 1}_di" bpmnElement="Raia_${i + 1}" isHorizontal="true"><dc:Bounds x="0" y="${r.y}" width="${largura}" height="${r.h}"/></bpmndi:BPMNShape>`).join("\n")}
${p.passos.map((s) => { const q = pos.get(s.id); return `<bpmndi:BPMNShape id="${id.get(s.id)}_di" bpmnElement="${id.get(s.id)}"${s.tipo === "decisao" ? ' isMarkerVisible="true"' : ""}><dc:Bounds x="${r1(q.x)}" y="${r1(q.y)}" width="${q.w}" height="${q.h}"/></bpmndi:BPMNShape>` }).join("\n")}
${linhas.map(({ pontos }, i) => `<bpmndi:BPMNEdge id="Fluxo_${i + 1}_di" bpmnElement="Fluxo_${i + 1}">${pontos.map(([x, y]) => `<di:waypoint x="${r1(x)}" y="${r1(y)}"/>`).join("")}</bpmndi:BPMNEdge>`).join("\n")}
</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>
`
}

export const apelido = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "processo"

function principal() {
  const [entrada, saida] = process.argv.slice(2)
  if (!entrada) { console.error("Uso: node mapa.mjs <processo.json> [pasta de saída]"); process.exit(2) }
  let p
  try { p = JSON.parse(readFileSync(entrada, "utf8").replace(/^\uFEFF/, "")) } catch (e) { console.error(`Não consegui ler o processo: ${e.message}`); process.exit(1) }
  const { erros, avisos } = conferir(p)
  if (erros.length) { console.error("O processo tem erros:\n- " + erros.join("\n- ")); process.exit(1) }
  const pasta = resolve(saida ?? dirname(resolve(entrada)))
  mkdirSync(pasta, { recursive: true })
  const base = `${apelido(p.nome)}-${p.versao === "futuro" ? "futuro" : "hoje"}`
  let nome = base
  for (let n = 2; existsSync(join(pasta, `${nome}.html`)) || existsSync(join(pasta, `${nome}.bpmn`)); n++) nome = `${base}-v${String(n).padStart(2, "0")}`
  writeFileSync(join(pasta, `${nome}.html`), html(p))
  writeFileSync(join(pasta, `${nome}.bpmn`), bpmn(p))
  const m = medir(p), porId = new Map(p.passos.map((s) => [s.id, s.nome ?? s.id]))
  console.log(JSON.stringify({ html: join(pasta, `${nome}.html`), bpmn: join(pasta, `${nome}.bpmn`), ...m, caminho: m.caminho.map((i) => porId.get(i)), avisos }, null, 2))
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) principal()
