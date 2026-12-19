// Autorização do conector: o Supabase Auth manda a pessoa para cá quando ela conecta o Spark no Claude.
// (Authentication > OAuth Server > Authorization path = /conectar.html)
import { $, comSessao, explicar, L, mostrar, sb } from "./agente-base.js"

const pedido = new URLSearchParams(location.search).get("authorization_id")

// O Supabase só conhece os aplicativos cadastrados à mão (o Claude). Esta conferência vale mesmo se um dia o registro
// automático for ligado: o nome dá para inventar, o endereço para onde o código da autorização volta, não.
function destinoAceito(endereco) {
  let u
  try { u = new URL(endereco) } catch { return null }
  if (u.protocol === "https:" && ["claude.ai", "claude.com"].includes(u.hostname)) return { nome: "Claude", volta: u.hostname, local: false }
  if (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)) return { nome: L("Um programa neste computador", "A program on this computer"), volta: u.host, local: true }
  return null
}
function parar(texto) { mostrar("carregando", false); mostrar("pedido", false); $("erro").textContent = texto }
function voltar(endereco) {
  if (!destinoAceito(endereco)) return parar(L("O endereço de volta não é do Claude. Nada foi autorizado.", "The return address isn't Claude's. Nothing was authorized."))
  location.replace(endereco)
}

let dados = null
function desenhar(usuario) {
  const d = destinoAceito(dados.redirect_uri)
  if (!d) return parar(L("Este aplicativo não é o Claude, então o Spark não libera o acesso.", "This app isn't Claude, so Spark won't give it access."))
  $("aplicativo").textContent = d.local && dados.client?.name ? `${d.nome} ("${String(dados.client.name).slice(0, 40)}")` : d.nome
  $("conta").textContent = usuario.email ?? ""
  $("destino").textContent = L(`Depois, você volta para ${d.volta}.`, `You'll then go back to ${d.volta}.`)
  mostrar("carregando", false); mostrar("pedido")
}

async function responder(sim) {
  $("permitir").disabled = $("negar").disabled = true
  $("erro").textContent = ""
  const { data, error } = sim
    ? await sb.auth.oauth.approveAuthorization(pedido, { skipBrowserRedirect: true })
    : await sb.auth.oauth.denyAuthorization(pedido, { skipBrowserRedirect: true })
  if (error) { $("permitir").disabled = $("negar").disabled = false; $("erro").textContent = explicar(error); return }
  voltar(data.redirect_url)
}
$("permitir").addEventListener("click", () => responder(true))
$("negar").addEventListener("click", () => responder(false))

if (!sb) parar(L("As contas do Spark ainda não estão abertas.", "Spark accounts aren't open yet."))
else if (!pedido) parar(L("Esta página abre sozinha quando você conecta o Spark dentro do Claude.", "This page opens by itself when you connect Spark inside Claude."))
else {
  sb.auth.getSession().then(({ data }) => { if (!data.session) mostrar("carregando", false) })
  comSessao($("entrar"), async (usuario) => {
    mostrar("carregando")
    const { data, error } = await sb.auth.oauth.getAuthorizationDetails(pedido)
    if (error) return parar(L("Este pedido venceu ou já foi usado. Volte ao Claude e conecte de novo.", "This request expired or was already used. Go back to Claude and connect again."))
    if (!("authorization_id" in data)) return voltar(data.redirect_url) // já tinha autorizado antes
    dados = data
    desenhar(usuario)
    document.addEventListener("spark-idioma", () => desenhar(usuario))
  })
}
