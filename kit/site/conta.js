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
  if (ativo) carregarComunidade()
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

// ---------- comunidade (a RLS só libera para quem tem plano) ----------
async function carregarComunidade() {
  const { data: posts, error } = await sb.from("posts").select("id, autor_nome, texto, criado_em").order("criado_em", { ascending: false }).limit(50)
  if (error) return
  $("comunidade").classList.remove("oculto")
  const lista = $("posts")
  lista.replaceChildren()
  for (const p of posts) {
    const d = document.createElement("div")
    d.className = "post"
    const b = document.createElement("b"); b.textContent = p.autor_nome || t("conta.membro")
    const s = document.createElement("small"); s.textContent = new Date(p.criado_em).toLocaleString(local(), { dateStyle: "short", timeStyle: "short" })
    const txt = document.createElement("p"); txt.textContent = p.texto
    d.append(b, s, txt)
    lista.appendChild(d)
  }
}
$("form-post").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-post").textContent = ""
  const texto = $("texto-post").value.trim()
  if (texto.length < 2) return
  const { error } = await sb.from("posts").insert({ texto })
  if (error) { $("erro-post").textContent = emPortugues(error); return }
  $("texto-post").value = ""
  carregarComunidade()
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
})

// ---------- início ----------
sb.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") { $("tela-entrar").classList.add("oculto"); $("tela-senha").classList.remove("oculto"); return }
  if (evento === "SIGNED_IN" && !usuario) setTimeout(mostrarConta, 0)
})
sb.auth.getSession().then(({ data }) => { if (data.session) mostrarConta() })
