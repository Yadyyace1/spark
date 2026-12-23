// CRM interno do Spark: contas e contatos avulsos, com a etapa de cada um (lead, cadastrou, confirmou, pro).
// Quem protege os dados é o banco: crm_lista() e a tabela crm_contatos só respondem para quem está em public.equipe.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"

const $ = (id) => document.getElementById(id)
const CFG = window.SPARK_SUPABASE || {}
const sb = createClient(CFG.url, CFG.chave, { auth: { flowType: "pkce", persistSession: true } })

const ETAPAS = {
  lead: { nome: "Leads", curto: "Lead", dica: "contatos sem conta" },
  cadastrou: { nome: "Cadastraram", curto: "Cadastrou", dica: "ainda não confirmaram o e-mail" },
  confirmou: { nome: "Confirmaram", curto: "Confirmou", dica: "e-mail confirmado, plano grátis" },
  pro: { nome: "Pro", curto: "Pro", dica: "plano ativo" },
}
const PLANOS = { mensal: "Pro mensal", anual: "Pro anual", vitalicio: "Vitalício" }

let contatos = []
let filtroEtapa = ""
let aberto = null // contato da ficha (null = contato novo)

function avisar(texto, comBotaoEntrar = false) {
  $("crm").classList.add("oculto")
  $("crm-aviso").classList.remove("oculto")
  $("crm-aviso-texto").textContent = texto
  $("crm-aviso-entrar").classList.toggle("oculto", !comBotaoEntrar)
}

// ---------- datas ----------
const data = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—")
const relativo = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" })
function haQuanto(iso) {
  if (!iso) return "nunca"
  const min = (new Date(iso).getTime() - Date.now()) / 60000
  if (min > -60) return relativo.format(Math.round(min), "minute")
  if (min > -1440) return relativo.format(Math.round(min / 60), "hour")
  if (min > -1440 * 45) return relativo.format(Math.round(min / 1440), "day")
  return data(iso)
}
function plano(c) {
  if (!c.plano) return c.conta ? "Grátis" : "—"
  if (c.plano !== "vitalicio" && c.ativo_ate && new Date(c.ativo_ate) < new Date()) return `${PLANOS[c.plano]} (venceu em ${data(c.ativo_ate)})`
  return PLANOS[c.plano] + (c.ativo_ate && c.plano !== "vitalicio" ? ` até ${data(c.ativo_ate)}` : "")
}
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e }

// ---------- carregar ----------
async function carregar() {
  const { data: lista, error } = await sb.rpc("crm_lista")
  if (error) {
    avisar(/crm_lista|function|schema cache/i.test(error.message)
      ? "O CRM ainda não foi ligado no banco: rode kit/supabase/migracao-0.24-crm.sql no SQL Editor do Supabase."
      : `Não consegui carregar o CRM: ${error.message}`)
    return
  }
  contatos = lista ?? []
  $("crm-aviso").classList.add("oculto")
  $("crm").classList.remove("oculto")
  montarEtiquetas()
  desenhar()
}

function montarEtiquetas() {
  const todas = [...new Set(contatos.flatMap((c) => c.etiquetas ?? []))].sort((a, b) => a.localeCompare(b, "pt-BR"))
  const sel = $("filtro-etiqueta"), atual = sel.value
  sel.replaceChildren(el("option", { value: "", textContent: "Todas as etiquetas" }), ...todas.map((t) => el("option", { value: t, textContent: t })))
  sel.value = todas.includes(atual) ? atual : ""
}

// ---------- funil, filtros e tabela ----------
function desenhar() {
  const contas = contatos.filter((c) => c.etapa !== "lead")
  const conta = (e) => contatos.filter((c) => c.etapa === e).length
  const semana = contas.filter((c) => Date.now() - new Date(c.criado_em).getTime() < 7 * 864e5).length
  const pct = (n) => (contas.length ? ` · ${Math.round((n / contas.length) * 100)}%` : "")
  $("crm-resumo").textContent = `${contatos.length} contatos · ${contas.length} contas · ${semana} novas nos últimos 7 dias`

  const cartoes = [["", "Todos", contatos.length, "tudo junto"], ...Object.entries(ETAPAS).map(([k, v]) => [k, v.nome, conta(k), v.dica + (k === "confirmou" || k === "pro" ? pct(conta(k)) : "")])]
  $("funil").replaceChildren(...cartoes.map(([k, nome, n, dica]) => {
    const b = el("button", { type: "button", className: "etapa" + (filtroEtapa === k ? " on" : "") }, el("b", { textContent: String(n) }), el("strong", { textContent: nome }), el("span", { textContent: dica }))
    b.addEventListener("click", () => { filtroEtapa = k; desenhar() })
    return b
  }))

  const busca = $("busca").value.trim().toLowerCase()
  const etiqueta = $("filtro-etiqueta").value
  const visiveis = contatos.filter((c) =>
    (!filtroEtapa || c.etapa === filtroEtapa)
    && (!etiqueta || (c.etiquetas ?? []).includes(etiqueta))
    && (!busca || [c.nome, c.email, c.telefone, c.notas, ...(c.etiquetas ?? [])].join(" ").toLowerCase().includes(busca)))

  $("linhas").replaceChildren(...visiveis.map((c) => {
    const nome = el("td", {}, el("b", { textContent: c.nome || c.email.split("@")[0] || "(sem nome)" }), el("small", { textContent: c.email || c.telefone || "" }),
      ...(c.etiquetas ?? []).map((t) => el("span", { className: "tag-crm", textContent: t })))
    const tr = el("tr", { tabIndex: 0 },
      nome,
      el("td", {}, el("span", { className: `selo-etapa ${c.etapa}`, textContent: ETAPAS[c.etapa]?.curto ?? c.etapa })),
      el("td", { textContent: plano(c) }),
      el("td", { textContent: c.origem || "—" }),
      el("td", { textContent: data(c.criado_em) }),
      el("td", { textContent: c.conta ? haQuanto(c.ultimo_acesso) : "—" }),
      el("td", { textContent: c.boas_vindas_em ? `✓ ${data(c.boas_vindas_em)}` : "—" }))
    tr.addEventListener("click", () => abrir(c))
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter") abrir(c) })
    return tr
  }))
  $("vazio").classList.toggle("oculto", visiveis.length > 0)
}
$("busca").addEventListener("input", desenhar)
$("filtro-etiqueta").addEventListener("change", desenhar)

// ---------- ficha do contato ----------
function abrir(c) {
  aberto = c
  const avulso = !c || !c.conta
  $("ficha-titulo").textContent = c ? c.nome || c.email || "Contato" : "Novo contato"
  $("f-nome").value = c?.nome ?? ""
  $("f-email").value = c?.email ?? ""
  $("f-telefone").value = c?.telefone ?? ""
  $("f-etiquetas").value = (c?.etiquetas ?? []).join(", ")
  $("f-notas").value = c?.notas ?? ""
  // O nome e o e-mail de uma conta vêm da própria conta: aqui só dá para mudar os dos contatos avulsos.
  $("f-nome").disabled = !avulso
  $("f-email").disabled = !!c
  $("apagar").classList.toggle("oculto", !c || !avulso)
  $("erro-ficha").textContent = ""

  const info = c ? [
    ["Etapa", `${ETAPAS[c.etapa]?.curto ?? c.etapa} (${ETAPAS[c.etapa]?.dica ?? ""})`],
    ["Plano", plano(c)],
    ["Entrou em", data(c.criado_em)],
    ...(c.conta ? [["E-mail confirmado", c.confirmado_em ? data(c.confirmado_em) : "ainda não"], ["Último acesso", haQuanto(c.ultimo_acesso)],
      ["Boas-vindas", c.boas_vindas_em ? `enviado em ${data(c.boas_vindas_em)}` : "não enviado"], ["Idioma", c.idioma === "en" ? "inglês" : "português"]] : []),
    ["Origem", c.origem || "—"],
  ] : []
  $("ficha-info").replaceChildren(...info.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]))

  const rapidas = []
  if (c?.email) rapidas.push(el("a", { className: "bt contorno mini", href: `mailto:${c.email}`, textContent: "Escrever e-mail" }))
  const fone = (c?.telefone ?? "").replace(/\D/g, "")
  if (fone.length >= 10) rapidas.push(el("a", { className: "bt contorno mini", href: `https://wa.me/${fone.length <= 11 ? "55" + fone : fone}`, target: "_blank", rel: "noopener", textContent: "WhatsApp" }))
  $("ficha-acoes-rapidas").replaceChildren(...rapidas)
  $("ficha").showModal()
}
$("novo").addEventListener("click", () => abrir(null))
$("fechar").addEventListener("click", () => $("ficha").close())

const etiquetasDoCampo = () => [...new Set($("f-etiquetas").value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20)

$("salvar").addEventListener("click", async () => {
  $("erro-ficha").textContent = ""
  const campos = { telefone: $("f-telefone").value.trim(), etiquetas: etiquetasDoCampo(), notas: $("f-notas").value.trim() }
  if (!aberto || !aberto.conta) campos.nome = $("f-nome").value.trim()
  let resposta
  if (!aberto) {
    const email = $("f-email").value.trim()
    if (!campos.nome && !email && !campos.telefone) { $("erro-ficha").textContent = "Preencha pelo menos o nome, o e-mail ou o telefone."; return }
    resposta = await sb.from("crm_contatos").insert({ ...campos, email, origem: "manual" })
  } else {
    resposta = await sb.from("crm_contatos").update(campos).eq("id", aberto.id)
  }
  if (resposta.error) { $("erro-ficha").textContent = `Não salvou: ${resposta.error.message}`; return }
  $("ficha").close()
  carregar()
})

$("apagar").addEventListener("click", async () => {
  if (!aberto || aberto.conta) return
  if (!confirm(`Apagar o contato "${aberto.nome || aberto.email}"? Não dá para desfazer.`)) return
  const { error } = await sb.from("crm_contatos").delete().eq("id", aberto.id)
  if (error) { $("erro-ficha").textContent = `Não apagou: ${error.message}`; return }
  $("ficha").close()
  carregar()
})

// ---------- exportar (abre no Excel e no Google Planilhas) ----------
$("exportar").addEventListener("click", () => {
  const colunas = ["Nome", "E-mail", "Telefone", "Etapa", "Plano", "Origem", "Etiquetas", "Entrou em", "Último acesso", "Anotações"]
  // Um nome como "=HYPERLINK(...)" viraria fórmula no Excel: o apóstrofo na frente mantém como texto (telefone "+55..." passa).
  const texto = (v) => { const s = String(v ?? ""); return /^\s*[=+\-@]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s) ? "'" + s : s }
  const celula = (v) => `"${texto(v).replace(/"/g, '""')}"`
  const linhas = contatos.map((c) => [c.nome, c.email, c.telefone, ETAPAS[c.etapa]?.curto ?? c.etapa, plano(c), c.origem, (c.etiquetas ?? []).join(", "),
    data(c.criado_em), c.ultimo_acesso ? data(c.ultimo_acesso) : "", c.notas].map(celula).join(";"))
  const csv = "﻿" + [colunas.map(celula).join(";"), ...linhas].join("\r\n")
  const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: `spark-crm-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
})

// ---------- início ----------
$("sair").addEventListener("click", async () => { await sb.auth.signOut(); location.href = "conta.html" })

async function iniciar() {
  if (!CFG.url || !CFG.chave) { avisar("As contas do Spark ainda não foram configuradas (config.js)."); return }
  const { data: { user } } = await sb.auth.getUser()
  if (!user) { avisar("Entre na sua conta do Spark para abrir o CRM.", true); return }
  $("sair").classList.remove("oculto")
  const { data: daEquipe, error } = await sb.from("equipe").select("conta").eq("conta", user.id).maybeSingle()
  if (error) { avisar("O CRM ainda não foi ligado no banco: rode kit/supabase/migracao-0.24-crm.sql no SQL Editor do Supabase."); return }
  if (!daEquipe) { avisar("Esta página é só da equipe do Spark."); return }
  carregar()
}
iniciar()
