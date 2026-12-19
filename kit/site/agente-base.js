// O que as páginas do agente (agente.html e conectar.html) têm em comum: conta, idioma e o formulário de entrada.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"

export const CFG = window.SPARK_SUPABASE || {}
export const $ = (id) => document.getElementById(id)
export const mostrar = (id, sim = true) => $(id).classList.toggle("oculto", !sim)
export const sb = CFG.url && CFG.chave ? createClient(CFG.url, CFG.chave, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } }) : null

// ---------- idioma ----------
// O texto em português fica no HTML; o inglês, em data-en (texto) e data-en-ph (placeholder).
export const L = (pt, en) => (window.idiomaSpark?.() === "en" ? en : pt)
export const local = () => L("pt-BR", "en-US")
function traduzir() {
  for (const e of document.querySelectorAll("[data-en]")) { e.dataset.pt ??= e.textContent; e.textContent = L(e.dataset.pt, e.dataset.en) }
  for (const e of document.querySelectorAll("[data-en-ph]")) { e.dataset.ptPh ??= e.placeholder; e.placeholder = L(e.dataset.ptPh, e.dataset.enPh) }
}
document.addEventListener("spark-idioma", traduzir)

/** Cria um elemento. Texto entra sempre como texto, nunca como HTML. */
export function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false))
  return e
}

export function explicar(erro) {
  const m = String(erro?.message || erro || "")
  if (/invalid login credentials/i.test(m)) return window.t("erro.login")
  if (/email not confirmed/i.test(m)) return window.t("erro.confirmar")
  if (/rate limit|too many/i.test(m)) return window.t("erro.muitas")
  if (/failed to fetch|network/i.test(m)) return window.t("erro.rede")
  if (/limite de \d+ itens/.test(m)) return L("Você chegou ao limite de itens desta lista.", "You reached the limit of items in this list.")
  return L("Não deu certo agora. Tente de novo em instantes.", "That didn't work. Try again in a moment.")
}

// ---------- entrada ----------
/** Mostra o formulário dentro de "onde" até a pessoa entrar; depois chama aoEntrar(usuario) uma vez só. */
export function comSessao(onde, aoEntrar) {
  let feito = false
  const entrou = (sessao) => {
    if (feito || !sessao) return
    feito = true
    onde.replaceChildren()
    aoEntrar(sessao.user)
  }
  const email = el("input", { className: "campo", type: "email", required: true, autocomplete: "email", id: "entrar-email" })
  const senha = el("input", { className: "campo", type: "password", required: true, autocomplete: "current-password", id: "entrar-senha" })
  const erro = el("p", { className: "erro" }), bt = el("button", { className: "bt ambar", type: "submit" })
  const link = el("a", { href: "conta.html", target: "_blank", rel: "noopener" })
  erro.setAttribute("role", "alert")
  const form = el("form", { className: "entrar" }, email, senha, erro, bt, el("p", { className: "nota" }, link))
  const textos = () => {
    email.placeholder = window.t("conta.email"); senha.placeholder = window.t("conta.senha"); bt.textContent = window.t("conta.aba.entrar")
    email.setAttribute("aria-label", email.placeholder); senha.setAttribute("aria-label", senha.placeholder)
    link.textContent = L("Criar conta, entrar com o Google ou recuperar a senha", "Create an account, use Google or recover your password")
  }
  textos()
  document.addEventListener("spark-idioma", textos)
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    erro.textContent = ""; bt.disabled = true
    const r = await sb.auth.signInWithPassword({ email: email.value.trim(), password: senha.value })
    bt.disabled = false
    if (r.error) erro.textContent = explicar(r.error); else entrou(r.data.session)
  })
  sb.auth.getSession().then(({ data }) => { if (data.session) entrou(data.session); else if (!feito) onde.replaceChildren(form) })
  // Quem entrou na outra aba (conta.html) volta para cá já com a sessão.
  sb.auth.onAuthStateChange((_evento, sessao) => setTimeout(() => entrou(sessao), 0))
  addEventListener("focus", () => { if (!feito) sb.auth.getSession().then(({ data }) => entrou(data.session)) })
}

traduzir()
