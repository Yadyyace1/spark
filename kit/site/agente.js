// Painel do agente: memória, tarefas, clientes, rotinas da nuvem (Pro) e entregas.
// Lê e grava direto nas tabelas agente_*, com a sessão da pessoa: a RLS do banco só mostra as linhas dela.
import { $, CFG, comSessao, el, explicar, L, local, mostrar, sb } from "./agente-base.js"

const CONECTOR = CFG.conector || `${CFG.url}/functions/v1/conector`
const MODELO = `# Memória do negócio

## O negócio

## Clientes

## Produtos, serviços e preços

## Tom de voz

## Ferramentas

## Metas
`
const TIPOS = () => ({
  resumo: L("Resumo do dia", "Daily summary"),
  clientes: L("Clientes para retornar, com a mensagem pronta", "Customers to follow up with, message included"),
  posts: L("3 ideias de post com legenda", "3 post ideas with captions"),
  livre: L("Outro pedido", "Something else"),
})
const ETAPAS = () => ({ novo: L("Novo", "New"), conversando: L("Conversando", "Talking"), orcamento: L("Orçamento", "Quote sent"), cliente: L("Cliente", "Customer"), perdido: L("Perdido", "Lost") })
const DIAS = () => [...Array(7)].map((_, d) => new Date(2026, 0, 4 + d).toLocaleDateString(local(), { weekday: "short" }).replace(".", "")) // 4/1/2026 é domingo

const dados = { versao: 0, salvo: "", tarefas: [], clientes: [], rotinas: [], entregas: [], execucoes: [], pro: false }
const hoje = () => new Date().toLocaleDateString("sv-SE") // AAAA-MM-DD no fuso da pessoa
const dia = (d) => new Date(d + "T12:00:00").toLocaleDateString(local(), { day: "2-digit", month: "short" })
const quando = (d) => new Date(d).toLocaleString(local(), { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
/** Espera a resposta do banco e transforma o erro em exceção. */
const ok = async (pedido) => { const { data, error } = await pedido; if (error) throw error; return data }
const avisarErro = (id) => (e) => { $(id).textContent = explicar(e) }

// ---------- entregas e rotinas ----------
function desenharEntregas() {
  // Recarregar (ao voltar para a aba, por exemplo) não fecha a entrega que a pessoa estava lendo.
  const lendo = [...$("entregas").querySelectorAll("details[open]")].map((d) => d.dataset.id)
  const cartoes = dados.entregas.map((e) => {
    const copiar = el("button", { className: "bt contorno mini", type: "button", textContent: L("Copiar texto", "Copy text") })
    copiar.addEventListener("click", () => copiarTexto(copiar, e.texto))
    const apagar = el("button", { className: "link", type: "button", textContent: L("Apagar", "Delete") })
    apagar.addEventListener("click", async () => {
      if (!confirm(L("Apagar esta entrega?", "Delete this delivery?"))) return
      await ok(sb.from("agente_entregas").delete().eq("id", e.id)).catch((erro) => alert(explicar(erro)))
      carregar()
    })
    const caixa = el("details", { className: "entrega" + (e.lida ? "" : " nova") },
      el("summary", {}, el("span", { className: "miolo" }, e.titulo, el("small", { textContent: quando(e.criado_em) }))),
      el("p", { className: "texto", textContent: e.texto }), el("div", { className: "rodape-cartao" }, copiar, apagar))
    caixa.dataset.id = e.id
    caixa.open = lendo.includes(e.id)
    caixa.addEventListener("toggle", () => {
      if (!caixa.open || e.lida) return
      e.lida = true; caixa.classList.remove("nova")
      sb.from("agente_entregas").update({ lida: true }).eq("id", e.id).then(() => {})
    })
    return caixa
  })
  const ultima = dados.execucoes[0]
  if (ultima?.status === "rodando") cartoes.unshift(el("p", { className: "aviso", textContent: L("O agente está trabalhando agora.", "The agent is working right now.") }))
  if (ultima?.status === "falhou") cartoes.unshift(el("p", { className: "aviso", textContent: L(`A última rodada não deu certo: ${ultima.motivo}.`, "The last run didn't work. It will try again at the next time.") }))
  if (ultima?.status === "sem_limite") cartoes.unshift(el("p", { className: "aviso", textContent: L("O limite de trabalho na nuvem deste mês acabou. As rotinas voltam no dia 1º.", "This month's cloud limit is used up. Routines come back on the 1st.") }))
  $("entregas").replaceChildren(...cartoes)
}

function desenharRotinas() {
  // Com a nuvem desligada, uma rotina criada aqui nunca rodaria.
  mostrar("nuvem-breve", !CFG.nuvem); mostrar("sem-pro", CFG.nuvem && !dados.pro); mostrar("com-pro", CFG.nuvem && dados.pro)
  mostrar("rotinas-vazio", !dados.rotinas.length)
  mostrar("nova-rotina", dados.rotinas.length < 3 && $("form-rotina").classList.contains("oculto"))
  const nomes = DIAS()
  $("rotinas").replaceChildren(...dados.rotinas.map((r) => {
    const chave = el("input", { type: "checkbox", checked: r.ligada })
    chave.setAttribute("aria-label", L("Rotina ligada", "Routine on"))
    chave.addEventListener("change", () => ok(sb.from("agente_rotinas").update({ ligada: chave.checked }).eq("id", r.id)).then(carregar, (e) => { chave.checked = r.ligada; avisarErro("erro-rotina")(e) }))
    const tirar = el("button", { className: "tirar", type: "button", textContent: L("Apagar", "Delete") })
    tirar.addEventListener("click", async () => {
      if (!confirm(L("Apagar esta rotina?", "Delete this routine?"))) return
      await ok(sb.from("agente_rotinas").delete().eq("id", r.id)).catch((e) => alert(explicar(e)))
      carregar()
    })
    const dias = r.dias.length === 7 ? L("todos os dias", "every day") : [...r.dias].sort().map((d) => nomes[d]).join(", ")
    return el("li", {}, chave, el("div", { className: "miolo" }, r.tipo === "livre" ? r.pedido : TIPOS()[r.tipo],
      el("small", { textContent: `${dias} ${L("às", "at")} ${r.hora.slice(0, 5)}` + (r.ligada ? ` · ${L("próxima", "next")}: ${quando(r.proxima_em)}` : ` · ${L("desligada", "off")}`) }),
      r.tipo !== "livre" && r.pedido && el("small", { textContent: r.pedido })), tirar)
  }))
}

function prepararFormRotina() {
  const marcados = [...document.querySelectorAll("#r-dias input:checked")].map((i) => i.value)
  const tipo = $("r-tipo").value || "resumo"
  $("r-tipo").replaceChildren(...Object.entries(TIPOS()).map(([v, nome]) => new Option(nome, v, false, v === tipo)))
  $("r-dias").replaceChildren(...DIAS().map((nome, d) => el("label", {}, el("input", { type: "checkbox", value: d, checked: marcados.length ? marcados.includes(String(d)) : d >= 1 && d <= 5 }), el("span", { textContent: nome }))))
  rotularPedido()
}
function rotularPedido() {
  const livre = $("r-tipo").value === "livre"
  $("r-pedido").required = livre
  $("r-pedido-rotulo").textContent = livre ? L("O que você quer que ele prepare", "What you want it to prepare") : L("Algum detalhe? (opcional)", "Any detail? (optional)")
}
$("r-tipo").addEventListener("change", rotularPedido)
function abrirRotina(sim) { mostrar("form-rotina", sim); $("erro-rotina").textContent = ""; if (!sim) $("form-rotina").reset(); prepararFormRotina(); desenharRotinas() }
$("nova-rotina").addEventListener("click", () => abrirRotina(true))
$("cancelar-rotina").addEventListener("click", () => abrirRotina(false))
$("form-rotina").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-rotina").textContent = ""
  const dias = [...document.querySelectorAll("#r-dias input:checked")].map((i) => Number(i.value)), pedido = $("r-pedido").value.trim()
  if (!dias.length) { $("erro-rotina").textContent = L("Escolha pelo menos um dia.", "Pick at least one day."); return }
  if ($("r-tipo").value === "livre" && pedido.length < 5) { $("erro-rotina").textContent = L("Conte o que você quer que ele prepare.", "Tell it what to prepare."); return }
  try {
    await ok(sb.from("agente_rotinas").insert({ tipo: $("r-tipo").value, pedido, dias, hora: $("r-hora").value, avisar_email: $("r-email").checked, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo" }))
    abrirRotina(false)
    carregar()
  } catch (erro) { avisarErro("erro-rotina")(erro) }
})

// ---------- memória ----------
const mudou = () => $("memoria").value !== dados.salvo
$("form-memoria").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-memoria").textContent = $("memoria-ok").textContent = ""
  const texto = $("memoria").value
  try {
    // Só grava por cima da versão que está na tela: o Claude ou o agente podem ter anotado algo nesse meio-tempo.
    const r = dados.versao
      ? await ok(sb.from("agente_memoria").update({ texto }).eq("versao", dados.versao).select("versao"))
      : await ok(sb.from("agente_memoria").insert({ texto }).select("versao"))
    if (!r.length) throw { code: "23505" }
    dados.versao = r[0].versao; dados.salvo = texto
    $("memoria-ok").textContent = L("Salvo ✓", "Saved ✓")
    setTimeout(() => { $("memoria-ok").textContent = "" }, 2500)
  } catch (erro) {
    if (erro.code !== "23505") return avisarErro("erro-memoria")(erro)
    $("erro-memoria").textContent = L("A memória mudou em outro lugar. Copie o seu texto, recarregue a página e junte os dois.", "The memory changed somewhere else. Copy your text, reload the page and merge both.")
  }
})
addEventListener("beforeunload", (e) => { if (!$("tela").classList.contains("oculto") && mudou()) e.preventDefault() })

// ---------- tarefas ----------
function desenharTarefas() {
  mostrar("tarefas-vazio", !dados.tarefas.length)
  $("tarefas").replaceChildren(...dados.tarefas.map((t) => {
    const feita = el("input", { type: "checkbox" })
    feita.setAttribute("aria-label", L("Concluir: ", "Complete: ") + t.texto)
    feita.addEventListener("change", () => ok(sb.from("agente_tarefas").update({ feita_em: new Date().toISOString() }).eq("id", t.id)).then(carregar, (e) => { feita.checked = false; avisarErro("erro-tarefa")(e) }))
    const atrasada = t.para && t.para < hoje()
    return el("li", {}, feita, el("div", { className: "miolo" }, t.texto, t.para && el("small", { className: atrasada ? "atrasada" : "", textContent: (atrasada ? L("atrasada, era para ", "late, was due ") : L("para ", "due ")) + dia(t.para) })))
  }))
}
$("form-tarefa").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-tarefa").textContent = ""
  const texto = $("tarefa").value.trim()
  if (!texto) return
  try { await ok(sb.from("agente_tarefas").insert({ texto, para: $("tarefa-para").value || null })); e.target.reset(); carregar() } catch (erro) { avisarErro("erro-tarefa")(erro) }
})

// ---------- clientes ----------
let aberto = null
function desenharClientes() {
  const busca = $("busca").value.trim().toLowerCase(), etapas = ETAPAS()
  const lista = dados.clientes.filter((c) => !busca || `${c.nome} ${c.contato} ${c.notas}`.toLowerCase().includes(busca))
  mostrar("clientes-vazio", !lista.length)
  $("clientes").replaceChildren(...lista.slice(0, 50).map((c) => {
    const linha = el("button", { className: "linha", type: "button" }, el("b", { textContent: c.nome }),
      el("small", { textContent: [etapas[c.etapa], c.contato, c.proximo_passo].filter(Boolean).join(" · ") }),
      c.retorno_em && el("small", { className: c.retorno_em < hoje() ? "atrasada" : "", textContent: L("retornar em ", "follow up on ") + dia(c.retorno_em) }))
    linha.addEventListener("click", () => abrirFicha(c))
    return el("li", {}, linha)
  }))
}
function abrirFicha(c) {
  aberto = c
  $("ficha-titulo").textContent = c ? c.nome : L("Novo cliente", "New customer")
  $("c-etapa").replaceChildren(...Object.entries(ETAPAS()).map(([v, nome]) => new Option(nome, v)))
  $("c-nome").value = c?.nome ?? ""; $("c-contato").value = c?.contato ?? ""; $("c-etapa").value = c?.etapa ?? "novo"
  $("c-passo").value = c?.proximo_passo ?? ""; $("c-retorno").value = c?.retorno_em ?? ""; $("c-notas").value = c?.notas ?? ""
  $("erro-cliente").textContent = ""
  mostrar("apagar-cliente", !!c)
  $("ficha").showModal()
}
$("busca").addEventListener("input", desenharClientes)
$("novo-cliente").addEventListener("click", () => abrirFicha(null))
$("fechar-ficha").addEventListener("click", () => $("ficha").close())
$("form-cliente").addEventListener("submit", async (e) => {
  e.preventDefault()
  const campos = { nome: $("c-nome").value.trim(), contato: $("c-contato").value.trim(), etapa: $("c-etapa").value, proximo_passo: $("c-passo").value.trim(), retorno_em: $("c-retorno").value || null, notas: $("c-notas").value.trim() }
  if (!campos.nome) return
  try {
    await ok(aberto ? sb.from("agente_contatos").update(campos).eq("id", aberto.id) : sb.from("agente_contatos").insert(campos))
    $("ficha").close(); carregar()
  } catch (erro) { avisarErro("erro-cliente")(erro) }
})
$("apagar-cliente").addEventListener("click", async () => {
  if (!confirm(L(`Apagar ${aberto.nome} e as anotações?`, `Delete ${aberto.nome} and the notes?`))) return
  try { await ok(sb.from("agente_contatos").delete().eq("id", aberto.id)); $("ficha").close(); carregar() } catch (erro) { avisarErro("erro-cliente")(erro) }
})

// ---------- conector ----------
async function copiarTexto(botao, texto) {
  const antes = botao.textContent
  try { await navigator.clipboard.writeText(texto); botao.textContent = L("Copiado ✓", "Copied ✓") } catch { botao.textContent = L("Selecione e copie", "Select and copy") }
  setTimeout(() => { botao.textContent = antes }, 2000)
}
$("endereco").textContent = CONECTOR
$("copiar").addEventListener("click", () => copiarTexto($("copiar"), CONECTOR))
// Sem o registro automático de aplicativos no Supabase, a pessoa informa o código do Claude ao conectar.
if (CFG.conectorId) {
  $("codigo").textContent = CFG.conectorId
  $("copiar-codigo").addEventListener("click", () => copiarTexto($("copiar-codigo"), CFG.conectorId))
  $("ultimo-passo").start = 4
  mostrar("com-codigo")
}

// ---------- carregar ----------
function desenhar() { desenharEntregas(); desenharRotinas(); desenharTarefas(); desenharClientes() }
async function carregar() {
  const [memoria, tarefas, clientes, rotinas, entregas, execucoes, plano] = await Promise.all([
    ok(sb.from("agente_memoria").select("texto, versao").maybeSingle()),
    ok(sb.from("agente_tarefas").select("id, texto, para").is("feita_em", null).order("para", { nullsFirst: false }).order("id").limit(200)),
    ok(sb.from("agente_contatos").select("id, nome, contato, etapa, proximo_passo, retorno_em, notas").order("atualizado_em", { ascending: false }).limit(2000)),
    ok(sb.from("agente_rotinas").select("id, tipo, pedido, dias, hora, ligada, proxima_em").order("criado_em")),
    ok(sb.from("agente_entregas").select("id, titulo, texto, lida, criado_em").order("criado_em", { ascending: false }).limit(10)),
    ok(sb.from("agente_execucoes").select("status, motivo, comecou_em").order("comecou_em", { ascending: false }).limit(1)),
    ok(sb.from("assinaturas").select("plano, ativo_ate").maybeSingle()),
  ])
  const primeira = $("tela").classList.contains("oculto")
  if (primeira || !mudou()) { dados.versao = memoria?.versao ?? 0; dados.salvo = memoria?.texto || MODELO; $("memoria").value = dados.salvo }
  const pro = plano?.plano === "vitalicio" || (["mensal", "anual"].includes(plano?.plano) && new Date(plano.ativo_ate) > new Date())
  Object.assign(dados, { tarefas, clientes, rotinas, entregas, execucoes, pro })
  desenhar()
}

if (!sb) $("aviso-entrar").textContent = L("As contas do Spark abrem em breve.", "Spark accounts open soon.")
else comSessao($("entrar"), async () => {
  try {
    prepararFormRotina()
    await carregar()
    mostrar("tela-entrar", false); mostrar("tela")
    document.addEventListener("spark-idioma", () => { prepararFormRotina(); desenhar() })
    addEventListener("focus", () => carregar().catch(() => {}))
    const r = await fetch(`${CONECTOR}/oauth-protected-resource`).catch(() => null)
    mostrar("conector-pronto", !!r?.ok); mostrar("conector-breve", !r?.ok)
  } catch (e) {
    // Enquanto a migração 0.25 não rodou no banco, as tabelas não existem.
    $("aviso-entrar").textContent = ["42P01", "PGRST205"].includes(e.code) ? L("O agente chega em breve.", "The agent is coming soon.") : explicar(e)
  }
})
