// Área do cliente do Spark: entrar e criar conta (Supabase Auth), plano e pagamento (Stripe, pelas funções do
// Supabase), configurações da conta e comunidade. O endereço e a chave publicável vêm de config.js.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"

const $ = (id) => document.getElementById(id)
const CFG = window.SPARK_SUPABASE || {}
const params = new URLSearchParams(location.search)
let modo = "entrar"

if (!CFG.url || !CFG.chave) {
  $("aviso-api").textContent = "As contas abrem em breve. Enquanto isso, fale com a gente para comprar."
  $("enviar").disabled = true
  throw new Error("Spark: contas ainda não configuradas (config.js)")
}

const sb = createClient(CFG.url, CFG.chave, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } })
const AQUI = location.origin + location.pathname

// ---------- traduz os erros mais comuns do Supabase ----------
function emPortugues(err) {
  const m = String(err?.message || err || "")
  if (/invalid login credentials/i.test(m)) return "E-mail ou senha errados."
  if (/email not confirmed/i.test(m)) return "Confirme o seu e-mail primeiro: o link chegou na sua caixa de entrada."
  if (/already registered|already exists/i.test(m)) return "Já existe uma conta com esse e-mail. Use Entrar."
  if (/password should be|weak password/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números."
  if (/rate limit|too many/i.test(m)) return "Muitas tentativas. Espere um minuto e tente de novo."
  if (/failed to fetch|network/i.test(m)) return "Não consegui falar com o servidor. Confira a internet e tente de novo."
  return m || "Algo deu errado. Tente de novo."
}

// ---------- entrar / criar conta ----------
document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
  modo = b.dataset.modo
  document.querySelectorAll(".abas button").forEach((x) => x.classList.toggle("on", x === b))
  $("nome").classList.toggle("oculto", modo !== "criar")
  $("senha").autocomplete = modo === "criar" ? "new-password" : "current-password"
  $("enviar").textContent = modo === "criar" ? "Criar conta" : "Entrar"
  $("erro-conta").textContent = ""
}))

$("form-conta").addEventListener("submit", async (e) => {
  e.preventDefault()
  $("erro-conta").textContent = ""
  $("enviar").disabled = true
  try {
    const email = $("email").value.trim(), password = $("senha").value
    if (modo === "criar") {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: AQUI, data: { nome: $("nome").value.trim(), idioma: "pt" } } })
      if (error) throw error
      if (!data.session) { $("erro-conta").textContent = "Conta criada! Abra o e-mail que enviamos e clique no link para confirmar."; return }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) throw error
    }
  } catch (err) { $("erro-conta").textContent = emPortugues(err) } finally { $("enviar").disabled = false }
})

$("esqueci").addEventListener("click", async () => {
  const email = $("email").value.trim()
  if (!email) { $("erro-conta").textContent = "Escreva o seu e-mail no campo acima e clique de novo."; return }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: AQUI })
  $("erro-conta").textContent = error ? emPortugues(error) : "Se houver uma conta com esse e-mail, o link para criar uma senha nova chegou na caixa de entrada."
})

if (CFG.google) {
  $("bloco-social").classList.remove("oculto")
  $("google").addEventListener("click", () => sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: AQUI + location.search } }))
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

  const [{ data: perfil }, { data: assinatura }] = await Promise.all([
    sb.from("perfis").select("nome").eq("id", usuario.id).maybeSingle(),
    sb.from("assinaturas").select("plano, ativo_ate, cliente_stripe, origem").eq("conta", usuario.id).maybeSingle(),
  ])
  $("conta-nome").textContent = perfil?.nome || usuario.email.split("@")[0]
  $("perfil-nome").value = perfil?.nome || ""
  $("conta-email").textContent = usuario.email

  const plano = assinatura?.plano || ""
  const ate = assinatura?.ativo_ate ? new Date(assinatura.ativo_ate) : null
  const ativo = plano === "vitalicio" || (plano === "anual" && ate && ate > new Date())
  $("plano-status").textContent = !ativo ? "Você ainda não tem um plano."
    : plano === "vitalicio" ? "Vitalício ✦ acesso para sempre."
    : `Anual, ativo até ${ate.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
  // Vitalício: nada para comprar. Anual pelo Stripe: renova sozinho. Anual pelo Mercado Pago: pode renovar antes de vencer.
  $("bloco-compra").classList.toggle("oculto", plano === "vitalicio")
  const anual = $("comprar").querySelector('[data-plano="anual"]')
  anual.classList.toggle("oculto", !!ativo && assinatura?.origem !== "mercadopago")
  if (ativo && assinatura?.origem === "mercadopago") anual.textContent = "Renovar o anual · R$ 99,90"
  $("portal").disabled = !assinatura?.cliente_stripe

  if (params.get("pago")) aviso("Pagamento recebido! A liberação leva alguns segundos: se o plano ainda não aparecer, atualize a página.")
  if (params.get("cancelado")) aviso("O pagamento foi cancelado. Nada foi cobrado.")
  if (params.get("pendente")) aviso("Pagamento em processamento (Pix ou boleto). O plano é liberado sozinho assim que o pagamento for confirmado.")
  if (ativo) carregarComunidade()
  else if (params.get("plano")) comprar(params.get("plano"))
}
function aviso(texto) { $("aviso-pagamento").textContent = texto; $("aviso-pagamento").classList.remove("oculto") }

// ---------- pagamento (as funções do Supabase falam com o Mercado Pago e o Stripe) ----------
const NOTAS = {
  mercadopago: "Pix, boleto ou cartão (Visa, Mastercard, Elo, Hipercard, American Express) em até 12x. No Mercado Pago o anual não renova sozinho: quando estiver perto de vencer, é só renovar aqui (os dias que faltam não se perdem).",
  stripe: "Cartão de crédito de qualquer país (Visa, Mastercard, American Express e outras). O anual renova sozinho todo ano; dá para cancelar a qualquer momento em Configurações.",
}
// Mercado Pago desligado por padrão (config.js: mercadopago: true para voltar com Pix, boleto e parcelamento).
const COM_MP = CFG.mercadopago === true
if (!COM_MP) $("meios").classList.add("oculto")
const meio = () => COM_MP ? (document.querySelector('input[name="meio"]:checked')?.value || "mercadopago") : "stripe"
function mostrarNota() { $("nota-meio").textContent = NOTAS[meio()] + " Os dados do cartão são digitados na página de pagamento e nunca passam pelo Spark." }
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
    const b = document.createElement("b"); b.textContent = p.autor_nome || "Membro"
    const s = document.createElement("small"); s.textContent = new Date(p.criado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })
    const t = document.createElement("p"); t.textContent = p.texto
    d.append(b, s, t)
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

// ---------- início ----------
sb.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") { $("tela-entrar").classList.add("oculto"); $("tela-senha").classList.remove("oculto"); return }
  if (evento === "SIGNED_IN" && !usuario) setTimeout(mostrarConta, 0)
})
sb.auth.getSession().then(({ data }) => { if (data.session) mostrarConta() })
