// Área do cliente do Spark: entrar e criar conta (Supabase Auth), plano e pagamento (Stripe, pelas funções do
// Supabase), configurações da conta e comunidade. O endereço e a chave publicável vêm de config.js.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"

const $ = (id) => document.getElementById(id)
const t = (k, v) => window.t(k, v)
const local = () => (window.idiomaSpark?.() === "en" ? "en-US" : "pt-BR")
const CFG = window.SPARK_SUPABASE || {}
const params = new URLSearchParams(location.search)
let modo = "entrar"

if (!CFG.url || !CFG.chave) {
  $("aviso-api").textContent = t("conta.em.breve")
  $("enviar").disabled = true
  throw new Error("Spark: contas ainda não configuradas (config.js)")
}

const sb = createClient(CFG.url, CFG.chave, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } })
const AQUI = location.origin + location.pathname

// ---------- traduz os erros mais comuns do Supabase (no idioma da página) ----------
function emPortugues(err) {
  const m = String(err?.message || err || "")
  if (/invalid login credentials/i.test(m)) return t("erro.login")
  if (/email not confirmed/i.test(m)) return t("erro.confirmar")
  if (/already registered|already exists/i.test(m)) return t("erro.existe")
  if (/password should be|weak password/i.test(m)) return t("erro.senha")
  if (/rate limit|too many/i.test(m)) return t("erro.muitas")
  if (/failed to fetch|network/i.test(m)) return t("erro.rede")
  return m || t("erro.geral")
}

// ---------- entrar / criar conta ----------
document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
  modo = b.dataset.modo
  document.querySelectorAll(".abas button").forEach((x) => x.classList.toggle("on", x === b))
  $("nome").classList.toggle("oculto", modo !== "criar")
  $("senha").autocomplete = modo === "criar" ? "new-password" : "current-password"
  $("enviar").dataset.t = modo === "criar" ? "conta.criar" : "conta.aba.entrar"
  $("enviar").textContent = t($("enviar").dataset.t)
  $("erro-conta").textContent = ""
}))

$("form-conta").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-conta").textContent = ""
  $("enviar").disabled = true
  try {
    const email = $("email").value.trim(), password = $("senha").value
    if (modo === "criar") {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: AQUI, data: { nome: $("nome").value.trim(), idioma: window.idiomaSpark?.() ?? "pt" } } })
      if (error) throw error
      if (!data.session) { $("erro-conta").textContent = t("msg.confirme"); $("bloco-reenviar").classList.remove("oculto"); return }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) throw error
    }
  } catch (err) {
    $("erro-conta").textContent = emPortugues(err)
    if (/email not confirmed/i.test(String(err?.message))) $("bloco-reenviar").classList.remove("oculto")
  } finally { $("enviar").disabled = false }
})

// O e-mail de confirmação não chegou: manda de novo (o Supabase limita a um por minuto).
$("reenviar").addEventListener("click", async () => {
  const email = $("email").value.trim()
  if (!email) { $("erro-conta").textContent = t("msg.esqueci.email"); return }
  $("reenviar").disabled = true
  const { error } = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: AQUI } })
  $("erro-conta").textContent = error ? emPortugues(error) : t("msg.reenviado")
  setTimeout(() => { $("reenviar").disabled = false }, 60000)
})

$("esqueci").addEventListener("click", async () => {
  const email = $("email").value.trim()
  if (!email) { $("erro-conta").textContent = t("msg.esqueci.email"); return }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: AQUI })
  $("erro-conta").textContent = error ? emPortugues(error) : t("msg.esqueci.ok")
})

// ---------- entrar com Google, Outlook, Facebook, GitHub e X ----------
// Os cinco botões aparecem sempre. O Supabase diz quais redes já estão ligadas (Authentication > Sign In / Providers):
// essas entram direto; as que ainda não foram ligadas avisam que chegam em breve.
const ESCOPOS = { azure: "email openid profile", github: "read:user user:email" }
let ligadas = {}
fetch(CFG.url + "/auth/v1/settings", { headers: { apikey: CFG.chave } }).then((r) => r.json()).then((c) => { ligadas = c.external ?? {} }).catch(() => {})
$("bloco-social").classList.remove("oculto")
document.querySelectorAll(".rede").forEach((b) => {
  b.classList.remove("oculto")
  b.title = t("conta.rede", { rede: b.dataset.nome })
  b.setAttribute("aria-label", b.title)
  b.addEventListener("click", async () => {
    $("erro-conta").textContent = ""
    // O X é "x" (OAuth 2.0) nos projetos novos e "twitter" nos antigos.
    const provedor = b.dataset.rede === "x" ? (ligadas.x ? "x" : ligadas.twitter ? "twitter" : "") : ligadas[b.dataset.rede] ? b.dataset.rede : ""
    if (!provedor) { $("erro-conta").textContent = t("erro.rede.breve", { rede: b.dataset.nome }); return }
    b.disabled = true
    const { error } = await sb.auth.signInWithOAuth({ provider: provedor, options: { redirectTo: AQUI + location.search, scopes: ESCOPOS[provedor] } })
    if (error) { $("erro-conta").textContent = t("erro.rede.social", { rede: b.dataset.nome }); b.disabled = false }
  })
})
if (params.get("error_description")) $("erro-conta").textContent = params.get("error_description")

// O nome e a foto vêm da rede usada para entrar (cada uma chama de um jeito).
function daRede(u) {
  const m = u.user_metadata || {}
  return {
    nome: String(m.nome || m.full_name || m.name || m.user_name || m.preferred_username || "").trim().slice(0, 60),
    foto: m.avatar_url || m.picture || "",
  }
}

$("form-senha").addEventListener("submit", async (e) => {
  e.preventDefault()
  const { error } = await sb.auth.updateUser({ password: $("senha-nova").value })
  if (error) { $("erro-senha").textContent = emPortugues(error); return }
  $("tela-senha").classList.add("oculto")
  mostrarConta()
})

// ---------- conta ----------
let usuario = null
let ehEquipe = false
const eu = { nome: "", foto: "" } // meu nome e foto, para preencher o perfil e mostrar nos meus posts
async function mostrarConta() {
  const { data } = await sb.auth.getUser()
  usuario = data.user
  if (!usuario) return
  $("tela-entrar").classList.add("oculto")
  $("tela-conta").classList.remove("oculto")
  $("sair").classList.remove("oculto")

  const [{ data: perfil }, { data: assinatura }, { data: daEquipe }] = await Promise.all([
    sb.from("perfis").select("nome").eq("id", usuario.id).maybeSingle(),
    sb.from("assinaturas").select("plano, ativo_ate, cliente_stripe, origem").eq("conta", usuario.id).maybeSingle(),
    sb.from("equipe").select("conta").eq("conta", usuario.id).maybeSingle(),
  ])
  ehEquipe = !!daEquipe
  $("link-crm").classList.toggle("oculto", !daEquipe)
  // Boas-vindas: a função manda o e-mail uma vez só, depois que o e-mail foi confirmado (uma tentativa por sessão do navegador).
  if (usuario.email_confirmed_at && !sessionStorage.getItem("spark-boas-vindas")) {
    sessionStorage.setItem("spark-boas-vindas", "1")
    sb.functions.invoke("boas-vindas", { body: {} }).catch(() => {})
  }
  const rede = daRede(usuario)
  // Conta criada pela rede: guarda o nome que veio dela (uma vez só; depois a pessoa muda nas configurações).
  if (!perfil?.nome && rede.nome) {
    await sb.from("perfis").update({ nome: rede.nome }).eq("id", usuario.id)
    if (perfil) perfil.nome = rede.nome
  }
  const nomePerfil = perfil?.nome || rede.nome
  if (rede.foto.startsWith("https://")) { $("conta-foto").src = rede.foto; $("conta-foto").classList.remove("oculto") }
  $("conta-nome").textContent = nomePerfil || (usuario.email || "").split("@")[0]
  $("perfil-nome").value = nomePerfil || ""
  $("conta-email").textContent = usuario.email || ""
  eu.nome = nomePerfil || (usuario.email || "").split("@")[0]
  eu.foto = rede.foto.startsWith("https://") ? rede.foto : ""

  const plano = assinatura?.plano || ""
  const ate = assinatura?.ativo_ate ? new Date(assinatura.ativo_ate) : null
  const ativo = plano === "vitalicio" || ((plano === "anual" || plano === "mensal") && ate && ate > new Date())
  // Texto do plano no idioma atual (refeito quando a pessoa troca o idioma).
  estadoPlano = () => {
    $("plano-status").textContent = !ativo ? t("conta.sem.plano")
      : plano === "vitalicio" ? t("conta.vitalicio")
      : t(plano === "mensal" ? "conta.mensal.ate" : "conta.anual.ate", { data: ate.toLocaleDateString(local()) })
  }
  estadoPlano()
  // Vitalício: nada para comprar. Pro pelo Stripe: renova sozinho (quem tem o mensal ainda pode passar para o anual ou o vitalício).
  // Anual pelo Mercado Pago: pode renovar antes de vencer.
  $("bloco-compra").classList.toggle("oculto", plano === "vitalicio")
  const anual = $("comprar").querySelector('[data-plano="anual"]')
  anual.classList.toggle("oculto", !!ativo && plano === "anual" && assinatura?.origem !== "mercadopago")
  $("comprar").querySelector('[data-plano="mensal"]').classList.toggle("oculto", !!ativo)
  if (ativo && assinatura?.origem === "mercadopago") { anual.dataset.t = "conta.renovar"; anual.textContent = t("conta.renovar") }
  $("portal").disabled = !assinatura?.cliente_stripe

  if (params.get("pago")) aviso("msg.pago")
  if (params.get("cancelado")) aviso("msg.cancelado")
  if (params.get("pendente")) aviso("msg.pendente")
  if (ativo) iniciarComunidade()
  else if (params.get("plano")) comprar(params.get("plano"))
}
function aviso(chave) { $("aviso-pagamento").dataset.t = chave; $("aviso-pagamento").textContent = t(chave); $("aviso-pagamento").classList.remove("oculto") }
let estadoPlano = () => {}

// ---------- pagamento (as funções do Supabase falam com o Mercado Pago e o Stripe) ----------
const NOTAS = { mercadopago: "conta.nota.mp", stripe: "conta.nota.stripe" }
// Mercado Pago desligado por padrão (config.js: mercadopago: true para voltar com Pix, boleto e parcelamento).
const COM_MP = CFG.mercadopago === true
if (!COM_MP) $("meios").classList.add("oculto")
const meio = () => COM_MP ? (document.querySelector('input[name="meio"]:checked')?.value || "mercadopago") : "stripe"
function mostrarNota() { $("nota-meio").textContent = t(NOTAS[meio()]) }
document.querySelectorAll('input[name="meio"]').forEach((r) => r.addEventListener("change", mostrarNota))
mostrarNota()
async function pagamento(corpo) {
  const { data, error } = await sb.functions.invoke("pagamento", { body: corpo })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
    throw new Error(msg)
  }
  return data
}
async function comprar(plano) {
  $("erro-compra").textContent = ""
  try { location.href = (await pagamento({ acao: "checkout", plano, provedor: meio() })).url }
  catch (e) { $("erro-compra").textContent = e.message }
}
document.querySelectorAll("#comprar [data-plano]").forEach((b) => b.addEventListener("click", () => comprar(b.dataset.plano)))
$("portal").addEventListener("click", async () => {
  $("erro-portal").textContent = ""
  try { location.href = (await pagamento({ acao: "portal" })).url }
  catch (e) { $("erro-portal").textContent = e.message }
})

// ---------- configurações ----------
$("form-perfil").addEventListener("submit", async (e) => {
  e.preventDefault()
  const nome = $("perfil-nome").value.trim().slice(0, 60)
  const { error } = await sb.from("perfis").update({ nome }).eq("id", usuario.id)
  if (error) { alert(emPortugues(error)); return }
  $("conta-nome").textContent = nome || usuario.email.split("@")[0]
  $("perfil-ok").classList.remove("oculto")
  setTimeout(() => $("perfil-ok").classList.add("oculto"), 2000)
})

// ---------- comunidade: perfil + feed (a RLS só libera para quem tem plano) ----------
const RS = (id) => document.getElementById(id)
const quando = (iso) => new Date(iso).toLocaleString(local(), { dateStyle: "short", timeStyle: "short" })
const ICONES = {
  coracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7-4.6-9.2-9A4.6 4.6 0 0 1 12 6.5 4.6 4.6 0 0 1 21.2 11C19 15.4 12 20 12 20z"/></svg>',
  coracaoCheio: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.6-9.2-9A4.6 4.6 0 0 1 12 6.5 4.6 4.6 0 0 1 21.2 11C19 15.4 12 20 12 20z"/></svg>',
  balao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.3A8 8 0 1 1 21 12z"/></svg>',
}
function icone(nome) { const s = document.createElement("span"); s.setAttribute("aria-hidden", "true"); s.innerHTML = ICONES[nome]; return s.firstElementChild }
function inicial(nome) { const d = document.createElement("div"); d.className = "post-ini"; d.textContent = ((nome || "").trim()[0] || "✦").toUpperCase(); return d }
function avatar(foto, nome, classe = "") {
  if (typeof foto === "string" && foto.startsWith("https://")) {
    const img = document.createElement("img"); img.className = "rs-avatar " + classe; img.src = foto; img.alt = ""; img.referrerPolicy = "no-referrer"
    img.addEventListener("error", () => img.replaceWith(inicial(nome)))
    return img
  }
  return inicial(nome)
}
// Monta um link seguro (só http/https) a partir do que a pessoa digitou.
function seHttp(u) { try { const x = new URL(u); return x.protocol === "http:" || x.protocol === "https:" ? x.href : null } catch { return null } }
function linkSeguro(tipo, valor) {
  valor = (valor || "").trim(); if (!valor) return null
  if (tipo === "site") return seHttp(/^https?:\/\//i.test(valor) ? valor : "https://" + valor)
  if (tipo === "instagram") { if (/^https?:\/\//i.test(valor)) return seHttp(valor); const h = valor.replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, ""); return h ? "https://instagram.com/" + h : null }
  if (tipo === "whatsapp") { const d = valor.replace(/\D/g, ""); return d.length >= 8 ? "https://wa.me/" + d : null }
  return null
}

// ----- meu perfil da comunidade -----
function mostrarFotoPrevia() {
  const u = RS("rs-foto").value.trim(), img = RS("rs-foto-previa")
  if (u.startsWith("https://")) { img.src = u; img.classList.remove("oculto") } else img.classList.add("oculto")
}
function preencherPerfil(p) {
  RS("rs-apelido").value = p?.apelido || eu.nome || ""
  RS("rs-bio").value = p?.bio || ""
  RS("rs-negocio").value = p?.negocio || ""
  RS("rs-cidade").value = p?.cidade || ""
  RS("rs-site").value = p?.site || ""
  RS("rs-instagram").value = p?.instagram || ""
  RS("rs-whatsapp").value = p?.whatsapp || ""
  RS("rs-foto").value = p?.foto || eu.foto || ""
  RS("rs-publico").checked = !!p?.publico
  mostrarFotoPrevia()
}
RS("rs-foto").addEventListener("input", mostrarFotoPrevia)
$("form-rs-perfil").addEventListener("submit", async (e) => {
  e.preventDefault()
  RS("rs-perfil-erro").textContent = ""
  const campos = {
    apelido: RS("rs-apelido").value.trim(), bio: RS("rs-bio").value.trim(),
    negocio: RS("rs-negocio").value.trim(), cidade: RS("rs-cidade").value.trim(),
    site: RS("rs-site").value.trim(), instagram: RS("rs-instagram").value.trim(),
    whatsapp: RS("rs-whatsapp").value.trim(), foto: RS("rs-foto").value.trim(),
    publico: RS("rs-publico").checked,
  }
  const { error } = await sb.rpc("comunidade_salvar_perfil", { p_campos: campos })
  if (error) { RS("rs-perfil-erro").textContent = emPortugues(error); return }
  if (campos.apelido) eu.nome = campos.apelido
  if (campos.foto.startsWith("https://")) eu.foto = campos.foto
  RS("rs-perfil-ok").classList.remove("oculto")
  setTimeout(() => RS("rs-perfil-ok").classList.add("oculto"), 2000)
  carregarFeed()
})
RS("rs-apagar").addEventListener("click", async () => {
  if (!confirm(t("conta.rs.apagar.conf"))) return
  const { error } = await sb.from("perfis_comunidade").delete().eq("conta", usuario.id)
  if (error) { RS("rs-perfil-erro").textContent = emPortugues(error); return }
  preencherPerfil(null)
  carregarFeed()
})

// ----- feed -----
async function iniciarComunidade() {
  $("perfil-comunidade").classList.remove("oculto")
  $("comunidade").classList.remove("oculto")
  const { data } = await sb.rpc("comunidade_perfil", { p_de: usuario.id })
  preencherPerfil(data)
  carregarFeed()
}
async function carregarFeed() {
  const { data: posts, error } = await sb.rpc("comunidade_feed", { p_limite: 50 })
  if (error) return
  $("posts-vazio").classList.toggle("oculto", posts.length > 0)
  const lista = $("posts"); lista.replaceChildren()
  for (const p of posts) lista.appendChild(cartaoPost(p))
}
function cartaoPost(p) {
  const d = document.createElement("div"); d.className = "post"
  const topo = document.createElement("div"); topo.className = "post-topo"
  topo.appendChild(avatar(p.foto, p.nome))
  const cab = document.createElement("div")
  let nomeEl
  if (p.perfil) { nomeEl = document.createElement("button"); nomeEl.type = "button"; nomeEl.className = "post-nome"; nomeEl.addEventListener("click", () => verPerfil(p.autor)) }
  else { nomeEl = document.createElement("b"); nomeEl.className = "post-nome" }
  nomeEl.textContent = p.nome || t("conta.membro")
  const s = document.createElement("small"); s.textContent = quando(p.criado_em)
  cab.append(nomeEl, document.createElement("br"), s)
  topo.appendChild(cab)
  if (p.meu || ehEquipe) {
    const del = document.createElement("button"); del.type = "button"; del.className = "link post-apagar"; del.textContent = t("conta.rs.apagar.post")
    del.addEventListener("click", async () => {
      if (!confirm(t("conta.rs.apagar.post.conf"))) return
      const { error } = await sb.from("posts").delete().eq("id", p.id)
      if (!error) carregarFeed()
    })
    topo.appendChild(del)
  }
  const txt = document.createElement("p"); txt.textContent = p.texto

  const acoes = document.createElement("div"); acoes.className = "post-acoes"
  const curtir = document.createElement("button"); curtir.type = "button"; curtir.className = "acao-rs" + (p.eu_curti ? " on" : "")
  curtir.appendChild(icone(p.eu_curti ? "coracaoCheio" : "coracao"))
  const nc = document.createElement("span"); nc.textContent = p.curtidas || 0; curtir.appendChild(nc)
  curtir.addEventListener("click", () => alternarCurtir(p, curtir, nc))
  const comentar = document.createElement("button"); comentar.type = "button"; comentar.className = "acao-rs"
  comentar.appendChild(icone("balao"))
  const ncom = document.createElement("span"); ncom.textContent = p.comentarios || 0; comentar.appendChild(ncom)
  const area = document.createElement("div"); area.className = "post-coment oculto"
  comentar.addEventListener("click", () => {
    const abrir = area.classList.contains("oculto")
    area.classList.toggle("oculto", !abrir)
    if (abrir && !area.dataset.carregado) carregarComentarios(p, area, ncom)
  })
  acoes.append(curtir, comentar)
  d.append(topo, txt, acoes, area)
  return d
}
let ocupadoCurtir = false
async function alternarCurtir(p, bt, nc) {
  if (ocupadoCurtir) return; ocupadoCurtir = true
  const vai = !p.eu_curti
  p.eu_curti = vai; p.curtidas = Math.max(0, (p.curtidas || 0) + (vai ? 1 : -1))
  bt.classList.toggle("on", vai); bt.replaceChild(icone(vai ? "coracaoCheio" : "coracao"), bt.firstChild); nc.textContent = p.curtidas
  const { error } = vai ? await sb.from("curtidas").insert({ post: p.id }) : await sb.from("curtidas").delete().eq("post", p.id)
  if (error) { // desfaz
    p.eu_curti = !vai; p.curtidas = Math.max(0, p.curtidas + (vai ? -1 : 1))
    bt.classList.toggle("on", !vai); bt.replaceChild(icone(!vai ? "coracaoCheio" : "coracao"), bt.firstChild); nc.textContent = p.curtidas
  }
  ocupadoCurtir = false
}
async function carregarComentarios(p, area, ncom) {
  const { data: coms, error } = await sb.rpc("comunidade_comentarios", { p_post: p.id })
  if (error) return
  area.dataset.carregado = "1"
  p.comentarios = coms.length; ncom.textContent = p.comentarios
  area.replaceChildren()
  const lista = document.createElement("div"); lista.style.display = "grid"; lista.style.gap = "10px"
  if (!coms.length) { const v = document.createElement("p"); v.className = "rs-nota"; v.textContent = t("conta.rs.sem.comentarios"); lista.appendChild(v) }
  for (const c of coms) lista.appendChild(itemComentario(c, p, area, ncom))
  const form = document.createElement("form"); form.className = "coment-form"
  const inp = document.createElement("input"); inp.className = "campo"; inp.maxLength = 500; inp.placeholder = t("conta.rs.comentario")
  const bt = document.createElement("button"); bt.className = "bt ambar mini"; bt.type = "submit"; bt.textContent = t("conta.rs.enviar")
  form.append(inp, bt)
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    const texto = inp.value.trim(); if (!texto) return
    bt.disabled = true
    const { error } = await sb.from("comentarios").insert({ post: p.id, texto })
    bt.disabled = false
    if (error) { inp.title = emPortugues(error); return }
    inp.value = ""
    carregarComentarios(p, area, ncom)
  })
  area.append(lista, form)
}
function itemComentario(c, p, area, ncom) {
  const row = document.createElement("div"); row.className = "coment"
  row.appendChild(avatar(c.foto, c.nome))
  const corpo = document.createElement("div"); corpo.className = "coment-corpo"
  const b = document.createElement("b"); b.textContent = c.nome || t("conta.membro")
  if (c.perfil) { b.className = "post-nome"; b.style.cursor = "pointer"; b.addEventListener("click", () => verPerfil(c.autor)) }
  const s = document.createElement("small"); s.textContent = quando(c.criado_em)
  const txt = document.createElement("p"); txt.textContent = c.texto
  corpo.append(b, s, txt)
  row.appendChild(corpo)
  if (c.meu || ehEquipe) {
    const del = document.createElement("button"); del.type = "button"; del.className = "coment-apagar"; del.textContent = "✕"; del.title = t("conta.rs.apagar.post")
    del.addEventListener("click", async () => {
      if (!confirm(t("conta.rs.apagar.coment.conf"))) return
      const { error } = await sb.from("comentarios").delete().eq("id", c.id)
      if (!error) carregarComentarios(p, area, ncom)
    })
    row.appendChild(del)
  }
  return row
}

// ----- ver o perfil de um membro -----
async function verPerfil(conta) {
  const alvo = $("rs-ver-conteudo"); alvo.replaceChildren()
  $("rs-ver").showModal()
  const [{ data: perfil }, { data: posts }] = await Promise.all([
    sb.rpc("comunidade_perfil", { p_de: conta }),
    sb.rpc("comunidade_feed", { p_limite: 5, p_de: conta }),
  ])
  if (!perfil) {
    const v = document.createElement("p"); v.className = "rs-nota"; v.textContent = t("conta.rs.perfil.vazio"); alvo.appendChild(v)
  } else {
    const topo = document.createElement("div"); topo.className = "rs-ver-topo"
    topo.appendChild(avatar(perfil.foto, perfil.apelido, "grande"))
    const cab = document.createElement("div")
    const h = document.createElement("h2"); h.textContent = perfil.apelido || t("conta.membro"); cab.appendChild(h)
    const neg = [perfil.negocio, perfil.cidade].filter(Boolean).join(" · ")
    if (neg) { const n = document.createElement("p"); n.className = "rs-negocio"; n.textContent = neg; cab.appendChild(n) }
    topo.appendChild(cab); alvo.appendChild(topo)
    if (perfil.bio) { const bio = document.createElement("p"); bio.className = "rs-bio"; bio.textContent = perfil.bio; alvo.appendChild(bio) }
    const links = document.createElement("div"); links.className = "rs-links"
    adicionarLink(links, "site", perfil.site, "🌐 Site")
    adicionarLink(links, "instagram", perfil.instagram, "📸 Instagram")
    adicionarLink(links, "whatsapp", perfil.whatsapp, "💬 WhatsApp")
    if (links.children.length) alvo.appendChild(links)
  }
  if (posts && posts.length) {
    const wrap = document.createElement("div"); wrap.className = "rs-ver-posts"
    const h3 = document.createElement("h3"); h3.textContent = t("conta.rs.posts.de"); wrap.appendChild(h3)
    for (const p of posts) {
      const mini = document.createElement("div"); mini.className = "post"
      const tx = document.createElement("p"); tx.textContent = p.texto; tx.style.margin = "0"
      const sm = document.createElement("small"); sm.textContent = quando(p.criado_em)
      mini.append(tx, sm); wrap.appendChild(mini)
    }
    alvo.appendChild(wrap)
  }
}
function adicionarLink(cont, tipo, valor, rotulo) {
  const href = linkSeguro(tipo, valor); if (!href) return
  const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.textContent = rotulo
  cont.appendChild(a)
}

$("form-post").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-post").textContent = ""
  const texto = $("texto-post").value.trim()
  if (texto.length < 2) return
  const { error } = await sb.from("posts").insert({ texto })
  if (error) { $("erro-post").textContent = emPortugues(error); return }
  $("texto-post").value = ""
  carregarFeed()
})

$("sair").addEventListener("click", async () => {
  await sb.auth.signOut()
  location.href = "index.html"
})

// ---------- troca de idioma: refaz os textos que o script escreveu ----------
document.addEventListener("spark-idioma", () => {
  mostrarNota()
  estadoPlano()
  $("enviar").textContent = t(modo === "criar" ? "conta.criar" : "conta.aba.entrar")
  if (!$("comunidade").classList.contains("oculto")) carregarFeed() // refaz os botões do feed no novo idioma
})

// ---------- início ----------
sb.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") { $("tela-entrar").classList.add("oculto"); $("tela-senha").classList.remove("oculto"); return }
  if (evento === "SIGNED_IN" && !usuario) setTimeout(mostrarConta, 0)
})
sb.auth.getSession().then(({ data }) => { if (data.session) mostrarConta() })
