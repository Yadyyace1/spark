// Função "boas-vindas": manda o e-mail de boas-vindas uma vez só, logo depois que a pessoa confirma o e-mail.
// O site chama ao abrir a conta, com o token da sessão: cada pessoa só dispara o próprio e-mail, e uma vez
// (a marca fica em crm_contatos.boas_vindas_em, que aparece no CRM).
//
// Envio por SMTP na porta 465 (o Supabase bloqueia a 25 e a 587). Segredos (Edge Functions > Secrets):
//   SMTP_USUARIO  o Gmail que envia (o mesmo do SMTP do Auth)
//   SMTP_SENHA    a senha de app desse Gmail (myaccount.google.com/apppasswords), não a senha de entrar
//   SMTP_HOST     opcional, padrão smtp.gmail.com (para trocar de serviço depois sem mexer no código)
//   SMTP_NOME     opcional, nome do remetente (padrão "Spark")
import nodemailer from "npm:nodemailer@6.9.16"
import { admin, cors, responder, SITE } from "../_shared/comum.ts"

// Conta confirmada há mais tempo que isso (de antes do CRM existir) não recebe boas-vindas atrasadas.
const JANELA_DIAS = 7
const ENDERECO = SITE || "https://spark-claude.vercel.app"

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== "POST") return responder(req, 405, { erro: "use POST" })
  const usuarioSmtp = Deno.env.get("SMTP_USUARIO"), senhaSmtp = Deno.env.get("SMTP_SENHA")
  if (!usuarioSmtp || !senhaSmtp) return responder(req, 503, { erro: "o envio de e-mails ainda não foi ligado" })

  // Quem é: confere o token da sessão no Supabase Auth.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
  const db = admin()
  const { data: quem, error: erroUsuario } = await db.auth.getUser(token)
  if (erroUsuario || !quem.user) return responder(req, 401, { erro: "entre de novo" })
  const u = quem.user
  if (!u.email || !u.email_confirmed_at) return responder(req, 200, { enviado: false, motivo: "e-mail ainda não confirmado" })
  if (Date.now() - new Date(u.email_confirmed_at).getTime() > JANELA_DIAS * 864e5) return responder(req, 200, { enviado: false, motivo: "conta antiga" })

  // Garante o contato (caso o gatilho do banco tenha falhado) e reserva o envio: só uma chamada passa daqui.
  await db.from("crm_contatos").upsert(
    { conta: u.id, email: u.email, origem: String(u.app_metadata?.provider ?? "email").slice(0, 40) },
    { onConflict: "conta", ignoreDuplicates: true },
  )
  const { data: reservado } = await db.from("crm_contatos").update({ boas_vindas_em: new Date().toISOString() })
    .eq("conta", u.id).is("boas_vindas_em", null).select("id").maybeSingle()
  if (!reservado) return responder(req, 200, { enviado: false, motivo: "já enviado" })

  const { data: perfil } = await db.from("perfis").select("nome, idioma").eq("id", u.id).maybeSingle()
  const meta = u.user_metadata ?? {}
  const nomeCompleto = String(perfil?.nome || meta.nome || meta.full_name || meta.name || "").trim()
  const msg = mensagem(nomeCompleto.split(/\s+/)[0] ?? "", perfil?.idioma === "en" ? "en" : "pt")

  try {
    const smtp = nodemailer.createTransport({
      host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com", port: 465, secure: true,
      auth: { user: usuarioSmtp, pass: senhaSmtp },
    })
    await smtp.sendMail({
      from: { name: Deno.env.get("SMTP_NOME") || "Spark", address: usuarioSmtp },
      to: u.email, subject: msg.assunto, text: msg.texto, html: msg.html,
    })
  } catch (e) {
    // Não saiu: devolve a vez, para tentar de novo na próxima visita à conta.
    await db.from("crm_contatos").update({ boas_vindas_em: null }).eq("conta", u.id)
    console.error("boas-vindas: o envio falhou", e)
    return responder(req, 502, { erro: "o e-mail não saiu agora; tentamos de novo depois" })
  }
  return responder(req, 200, { enviado: true })
})

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))

/** O e-mail de boas-vindas, em português ou inglês (o idioma salvo no perfil). */
function mensagem(primeiroNome: string, idioma: "pt" | "en") {
  const nome = primeiroNome.slice(0, 40)
  const T = idioma === "en"
    ? {
      assunto: "Welcome to Spark ✦",
      titulo: nome ? `Great to have you here, ${nome}!` : "Great to have you here!",
      abre: "Your Spark account is confirmed. In a few minutes your AI will be ready to work your way.",
      passos: "Your first 3 steps:",
      lista: [
        ["Download the installer", "for Windows or Mac."],
        ["Open it and answer the assistant", "it learns how you work and connects your tools."],
        ["Ask Claude for your first task", "in plain words."],
      ],
      botao: "Download Spark", conta: "Open my account",
      duvida: "Any questions? Just reply to this email.",
      rodape: "You are getting this email because you created a Spark account.",
    }
    : {
      assunto: "Boas-vindas ao Spark ✦",
      titulo: nome ? `Que bom ter você aqui, ${nome}!` : "Que bom ter você aqui!",
      abre: "Sua conta no Spark está confirmada. Em poucos minutos a sua IA fica pronta para trabalhar do seu jeito.",
      passos: "Os 3 primeiros passos:",
      lista: [
        ["Baixe o instalador", "para Windows ou Mac."],
        ["Abra e responda o assistente", "ele aprende como você trabalha e liga as suas ferramentas."],
        ["Peça a primeira tarefa ao Claude", "do jeito que você falaria com uma pessoa."],
      ],
      botao: "Baixar o Spark", conta: "Ver minha conta",
      duvida: "Ficou alguma dúvida? É só responder este e-mail.",
      rodape: "Você recebeu esta mensagem porque criou uma conta no Spark.",
    }
  const baixar = `${ENDERECO}/#baixar`, conta = `${ENDERECO}/conta.html`

  const texto = [
    T.titulo, "", T.abre, "", T.passos,
    ...T.lista.map(([a, b], i) => `${i + 1}. ${a} ${b}`), "",
    `${T.botao}: ${baixar}`, `${T.conta}: ${conta}`, "", T.duvida, "", "— Spark", "", T.rodape,
  ].join("\n")

  const itens = T.lista.map(([a, b], i) => `
              <tr><td style="padding:0 0 12px;vertical-align:top;width:34px"><div style="width:26px;height:26px;border-radius:13px;background:#fbeacb;color:#9a610a;font:700 14px/26px Arial,sans-serif;text-align:center">${i + 1}</div></td>
                <td style="padding:2px 0 12px;font:15px/1.5 Arial,sans-serif;color:#3a3127"><b style="color:#1f1a14">${escapar(a)}</b> ${escapar(b)}</td></tr>`).join("")

  const html = `<!doctype html>
<html lang="${idioma === "en" ? "en" : "pt-BR"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(T.assunto)}</title></head>
<body style="margin:0;padding:0;background:#faf6ef">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e6dccb;border-radius:20px">
        <tr><td style="padding:30px 34px 6px;font:700 22px Arial,sans-serif;color:#1f1a14"><span style="color:#e0a33b">✦</span> Spark</td></tr>
        <tr><td style="padding:14px 34px 0;font:700 24px/1.3 Arial,sans-serif;color:#1f1a14">${escapar(T.titulo)}</td></tr>
        <tr><td style="padding:12px 34px 0;font:16px/1.55 Arial,sans-serif;color:#3a3127">${escapar(T.abre)}</td></tr>
        <tr><td style="padding:22px 34px 10px;font:700 15px Arial,sans-serif;color:#1f1a14">${escapar(T.passos)}</td></tr>
        <tr><td style="padding:0 34px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%">${itens}
          </table></td></tr>
        <tr><td style="padding:12px 34px 6px">
          <a href="${baixar}" style="display:inline-block;background:#e0a33b;color:#1a1206;font:700 16px Arial,sans-serif;text-decoration:none;padding:14px 28px;border-radius:12px">${escapar(T.botao)}</a>
          <a href="${conta}" style="display:inline-block;margin-left:14px;color:#6d604f;font:15px Arial,sans-serif">${escapar(T.conta)}</a>
        </td></tr>
        <tr><td style="padding:20px 34px 30px;font:15px/1.5 Arial,sans-serif;color:#3a3127">${escapar(T.duvida)}<br>— Spark</td></tr>
      </table>
      <p style="max-width:520px;margin:16px auto 0;font:12px/1.5 Arial,sans-serif;color:#8a7d6a">${escapar(T.rodape)}</p>
    </td></tr>
  </table>
</body></html>`
  return { assunto: T.assunto, texto, html }
}
