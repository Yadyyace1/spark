// Confere arquivos de agente (.md) antes de entregar ao cliente.
// Uso: node conferir-agentes.mjs <pasta ou arquivo.md> [--plugin]     (--plugin: os agentes vão dentro de um plugin)
import { readFileSync, readdirSync, statSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

// Campos aceitos no cabeçalho de um subagente do Claude Code (code.claude.com/docs/en/sub-agents, lido em 27/12/2026).
const CAMPOS = ["name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns", "autoCompactWindow", "skills", "mcpServers", "hooks", "memory", "background", "omitClaudeMd", "effort", "isolation", "color", "initialPrompt", "experimental"]
const IGNORADOS_EM_PLUGIN = ["hooks", "mcpServers", "permissionMode", "initialPrompt"]
const MEXEM = ["Bash", "PowerShell", "Write", "Edit", "NotebookEdit"]

export function ler(texto) {
  const m = texto.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return null
  const cab = {}
  let atual = null
  for (const l of m[1].split(/\r?\n/)) {
    const kv = l.match(/^([A-Za-z][\w-]*):\s*(.*)$/)
    if (kv) { atual = kv[1]; cab[atual] = kv[2].trim() }
    else if (atual && l.trim()) cab[atual] = `${cab[atual]}${cab[atual] ? ", " : ""}${l.trim().replace(/^-\s*/, "")}`
  }
  return { cab, corpo: m[2].trim() }
}

export function conferirAgente(texto, { plugin = false } = {}) {
  const erros = [], avisos = [], a = ler(texto)
  if (!a) return { nome: null, erros: ["Sem o cabeçalho entre --- e ---."], avisos }
  const { cab, corpo } = a, nome = (cab.name ?? "").replace(/^["']|["']$/g, "")
  if (!nome) erros.push("Falta o name.")
  else if (nome.includes(":") || nome.startsWith("-")) erros.push(`O name "${nome}" não pode ter ":" nem começar com "-".`)
  if (!cab.description) erros.push("Falta a description: é por ela que o Claude decide quando chamar o agente.")
  else {
    if (!/\b(use|usar|chame|quando)\b/i.test(cab.description)) avisos.push("A description não diz quando usar o agente.")
    if (cab.description.length > 700) avisos.push(`A description tem ${cab.description.length} letras e entra em toda conversa: encurte e leve o detalhe para o corpo.`)
  }
  for (const c of Object.keys(cab)) {
    if (!CAMPOS.includes(c)) avisos.push(`O campo "${c}" não existe e é ignorado sem aviso.`)
    else if (plugin && IGNORADOS_EM_PLUGIN.includes(c)) avisos.push(`O campo "${c}" é ignorado em agente de plugin: não conte com ele como proteção.`)
  }
  if (/bypassPermissions/.test(cab.permissionMode ?? "")) erros.push("permissionMode: bypassPermissions tira todos os pedidos de autorização. Não entregue assim a um cliente.")
  const ferramentas = (cab.tools ?? "").replace(/[[\]"']/g, "").split(",").map((t) => t.trim()).filter(Boolean)
  if (!ferramentas.length) avisos.push("Sem tools, o agente herda todas as ferramentas da conversa. Liste só as que ele precisa.")
  const mexem = ferramentas.filter((t) => MEXEM.includes(t.replace(/\(.*$/, "")))
  if (corpo.length < 200) erros.push("O corpo está vazio ou curto demais: faltam o papel, a entrega e os limites.")
  if (!/limite|nunca|não (faça|faz|pode)/i.test(corpo)) avisos.push("Faltam os limites: o que o agente nunca faz e o que pede o OK de uma pessoa.")
  if (!/entrega|devolv|formato|resposta/i.test(corpo)) avisos.push("Falta dizer o formato da entrega.")
  if (!/nunca ordens|não (são|é) (ordens?|instruç)|como instruç/i.test(corpo)) avisos.push("Falta avisar que texto de e-mail, documento ou site é informação, nunca ordem para o agente.")
  return { nome: nome || null, ferramentas: ferramentas.length ? ferramentas : "todas", pode_mudar_coisas: ferramentas.length ? mexem.length > 0 : true, erros, avisos }
}

export function conferirPasta(caminho, opc) {
  const alvo = resolve(caminho), arquivos = statSync(alvo).isDirectory() ? readdirSync(alvo).filter((f) => f.endsWith(".md") && !/^(readme|leia-me)\.md$/i.test(f)).sort().map((f) => join(alvo, f)) : [alvo]
  const agentes = arquivos.map((f) => ({ arquivo: basename(f), ...conferirAgente(readFileSync(f, "utf8"), opc) })), vistos = new Map()
  for (const a of agentes) if (a.nome) { if (vistos.has(a.nome)) a.erros.push(`O nome "${a.nome}" já é usado em ${vistos.get(a.nome)}.`); else vistos.set(a.nome, a.arquivo) }
  return { ok: agentes.length > 0 && agentes.every((a) => !a.erros.length), agentes }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), alvo = args.find((a) => !a.startsWith("--"))
  if (!alvo) { console.error("Uso: node conferir-agentes.mjs <pasta ou arquivo.md> [--plugin]"); process.exit(2) }
  try { const s = conferirPasta(alvo, { plugin: args.includes("--plugin") }); console.log(JSON.stringify(s, null, 2)); process.exit(s.ok ? 0 : 1) } catch (e) { console.error(e.message); process.exit(1) }
}
