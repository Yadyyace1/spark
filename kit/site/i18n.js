// Spark: idioma (português ou inglês) e tema (escuro ou claro) do site.
// Carregado no <head>, antes do resto, para a página já abrir no tema e no idioma certos.
// Textos: elementos com data-t="chave" (texto), data-t-html="chave" (com marcação) e
// data-t-attr="atributo:chave" (ex.: placeholder). Os scripts usam window.t("chave").
(() => {
  const TEXTOS = {
    pt: {
      "meta.titulo": "Spark · Sua IA pronta para o seu trabalho",
      "meta.descricao": "O Spark configura a sua IA para o seu trabalho em minutos: conectores, habilidades prontas, temas e um painel de início, com instalação em dois cliques no Windows e no Mac.",
      "nav.como": "Como funciona", "nav.recursos": "Recursos", "nav.planos": "Planos", "nav.duvidas": "Dúvidas", "nav.entrar": "Entrar", "nav.sair": "Sair", "nav.baixar": "Baixar",
      "baixar.etiqueta": "Baixar", "baixar.titulo": "Baixe o instalador", "baixar.sub": "Descompacte o arquivo e abra o instalador com dois cliques. Ele instala o que faltar e abre o assistente.",
      "baixar.win": "Baixar para Windows", "baixar.mac": "Baixar para Mac", "baixar.aviso.q": "Apareceu um aviso?",
      "baixar.win.aviso": "O Windows pode mostrar \"O Windows protegeu o computador\". Clique em Mais informações e depois em Executar assim mesmo. Ou, sem aviso nenhum: abra o PowerShell, cole este comando e aperte Enter.",
      "baixar.mac.aviso": "Se o Mac disser que não pode abrir, clique com o botão direito no instalador e escolha Abrir. Ou, sem aviso nenhum: abra o Terminal, cole este comando e aperte Enter.",
      "baixar.versao": "Versão {versao} · atualizada em {data}", "baixar.peso.win": "Windows 10 e 11 · {mb} MB", "baixar.peso.mac": "macOS (Apple Silicon e Intel) · {mb} MB",
      "bt.idioma": "Mudar o idioma", "bt.tema.claro": "Usar o tema claro", "bt.tema.escuro": "Usar o tema escuro",
      "hero.selo": "✦ Para quem quer usar IA de verdade, sem complicação",
      "hero.titulo": "Sua IA <em>pronta para o seu trabalho</em> em minutos",
      "hero.lead": "O Spark pergunta como você trabalha e configura a sua IA com o que faz sentido: conectores, habilidades prontas, um visual seu e um painel de início. Dois cliques no Windows ou no Mac. Nada é instalado sem o seu OK.",
      "hero.cta": "Quero o Spark ✦", "hero.cta2": "Ver como funciona",
      "hero.ias": "Funciona hoje com o Claude · ChatGPT, Gemini e Cursor em breve",
      "num.conectores": "conectores e ferramentas", "num.habilidades": "habilidades prontas", "num.temas": "temas visuais", "num.idiomas": "idiomas",
      "como.etiqueta": "Como funciona", "como.titulo": "Do download ao trabalho rendendo", "como.sub": "Você conta como trabalha. O Spark cuida da parte técnica.",
      "como.1.t": "Baixe e abra", "como.1.p": "O instalador prepara o computador, instala a sua IA pelo instalador oficial e abre o login. Windows e Mac.",
      "como.2.t": "Conte como você trabalha", "como.2.p": "Área, tarefas, ferramentas e quanto quer gastar. O Spark recomenda só o que combina com você.",
      "como.3.t": "Escolha o visual e as habilidades", "como.3.p": "Tema, fundo animado ou sua foto, painel de início e as habilidades que fazem sentido. Tudo com prévia.",
      "como.4.t": "Instale com um clique", "como.4.p": "O que é automático instala sozinho; chaves e logins têm um passo a passo. Suporte no canto da tela.",
      "rec.etiqueta": "Recursos", "rec.titulo": "Tudo o que a sua IA precisa para trabalhar",
      "rec.1.t": "Conectores certos", "rec.1.p": "Gmail, Drive, Notion, Canva, Figma, Adobe, WhatsApp Business, Meta Ads, Stripe, GitHub e mais de 90 outros.",
      "rec.2.t": "29 habilidades prontas", "rec.2.p": "Roteiro de vídeo, legendas, carrossel, e-mails, propostas, preço, bot de WhatsApp, estudo, rotina e muito mais.",
      "rec.3.t": "Uma IA com a sua cara", "rec.3.p": "10 temas, 5 com fundo animado, fundo com a sua foto e estilos de mensagem.",
      "rec.4.t": "Painel Hoje", "rec.4.p": "Pedido rápido, atalhos, suas habilidades, uso do limite, projetos, lembretes e o guia de comandos.",
      "rec.5.t": "Gaste menos do limite", "rec.5.p": "Cinco níveis de economia, do mínimo ao extremo. O Spark só liga o que vale a pena.",
      "rec.6.t": "Comunidade", "rec.6.p": "Mural e grupo de quem usa o Spark: dicas, fluxos prontos e ajuda de quem já passou pelo mesmo.",
      "temas.etiqueta": "Temas", "temas.titulo": "Escolha o clima da sua IA", "temas.tema": "tema",
      "planos.etiqueta": "Planos", "planos.titulo": "Um plano simples, sem surpresa", "planos.sub": "Os dois dão acesso à plataforma, aos conectores, às habilidades, às atualizações e à área de login com a comunidade.",
      "plano.anual": "Anual", "plano.anual.preco": "R$ 99,90<small> /ano</small>", "plano.anual.eq": "menos de R$ 8,50 por mês",
      "plano.anual.1": "Instalador Windows e Mac", "plano.anual.2": "104 conectores e 29 habilidades", "plano.anual.3": "Temas, painel e 10 idiomas", "plano.anual.4": "Atualizações durante o ano", "plano.anual.5": "Comunidade e suporte",
      "plano.anual.cta": "Assinar o anual",
      "plano.vit": "Vitalício", "plano.vit.fita": "Melhor valor", "plano.vit.preco": "R$ 499<small> uma vez</small>", "plano.vit.eq": "paga uma vez, usa para sempre",
      "plano.vit.1": "Tudo do anual", "plano.vit.2": "Todas as atualizações futuras", "plano.vit.3": "Novas IAs, conectores e habilidades sem pagar de novo", "plano.vit.4": "Comunidade para sempre", "plano.vit.5": "Prioridade no suporte",
      "plano.vit.cta": "Quero o vitalício ✦",
      "planos.garantia": "Pagamento seguro pela Stripe · cartão de crédito · cancele o anual quando quiser.",
      "faq.etiqueta": "Dúvidas", "faq.titulo": "Perguntas frequentes",
      "faq.1.q": "Preciso saber programar?", "faq.1.a": "Não. O Spark pergunta como você trabalha em linguagem simples e instala o resto. Cada etapa tem explicação e um suporte no canto da tela.",
      "faq.2.q": "Com quais IAs funciona?", "faq.2.a": "Hoje o Spark configura o Claude (os planos Pro ou Max rendem mais). ChatGPT, Gemini e Cursor estão chegando: você escolhe a IA e o Spark configura sozinho. Quem já é cliente recebe sem pagar de novo.",
      "faq.3.q": "Minhas senhas e chaves ficam seguras?", "faq.3.a": "Ficam só no seu computador: o Spark nunca pede chave no chat e não envia nada para o nosso servidor. Ele guarda só a sua conta (e-mail, nome e plano).",
      "faq.4.q": "Funciona no Mac?", "faq.4.a": "Sim: há um instalador para Windows (Spark para Windows.exe) e outro para Mac (Spark para Mac.command).",
      "faq.5.q": "O que acontece quando o anual acaba?", "faq.5.a": "Tudo o que já foi instalado continua funcionando. Você só deixa de receber atualizações e o acesso à comunidade até renovar.",
      "faq.6.q": "Posso mudar as escolhas depois?", "faq.6.a": "Pode: abra o assistente do Spark de novo para trocar o tema, as habilidades e os conectores quando quiser.",
      "fim.titulo": "Deixa com a gente. ✦", "fim.lead": "Sua IA pronta, do seu jeito, em minutos.", "fim.cta": "Escolher meu plano", "fim.cta2": "Já sou cliente",
      "rodape.dir": "© 2026 Spark", "rodape.aviso": "O Spark é independente: não é afiliado à Anthropic, à OpenAI, ao Google nem ao Cursor.",
      // página de conta
      "conta.titulo": "Spark · Sua conta",
      "conta.entrar.titulo": "Entre no Spark", "conta.entrar.sub": "Para assinar, baixar e participar da comunidade.",
      "conta.aba.entrar": "Entrar", "conta.aba.criar": "Criar conta",
      "conta.nome": "Como quer ser chamado", "conta.email": "seu@email.com", "conta.senha": "Senha", "conta.criar": "Criar conta",
      "conta.esqueci": "Esqueci a senha", "conta.ou": "ou continue com", "conta.google": "Continuar com Google", "conta.rede": "Continuar com {rede}", "erro.rede.social": "Não deu para entrar com {rede}. Tente de novo ou use o e-mail.",
      "conta.senha.titulo": "Crie uma senha nova", "conta.senha.nova": "Senha nova (8 ou mais caracteres)", "conta.senha.salvar": "Salvar e entrar",
      "conta.ola": "Olá,", "conta.plano": "Seu plano", "conta.sem.plano": "Você ainda não tem um plano.", "conta.vitalicio": "Vitalício ✦ acesso para sempre.", "conta.anual.ate": "Anual, ativo até {data}.",
      "conta.comprar.anual": "Anual · R$ 99,90/ano", "conta.comprar.vit": "Vitalício · R$ 499", "conta.renovar": "Renovar o anual · R$ 99,90",
      "conta.meio": "Como prefere pagar?", "conta.meio.br": "<b>Brasil</b> · Pix, boleto ou cartão em até 12x <small>(Mercado Pago)</small>", "conta.meio.int": "<b>Internacional</b> · cartão de qualquer país <small>(Stripe)</small>",
      "conta.nota.stripe": "Cartão de crédito de qualquer país (Visa, Mastercard, American Express e outras). O anual renova sozinho todo ano; dá para cancelar a qualquer momento em Configurações. Os dados do cartão são digitados na página de pagamento e nunca passam pelo Spark.",
      "conta.nota.mp": "Pix, boleto ou cartão em até 12x. No Mercado Pago o anual não renova sozinho: quando estiver perto de vencer, é só renovar aqui. Os dados do cartão são digitados na página de pagamento e nunca passam pelo Spark.",
      "conta.instalador": "Instalador", "conta.instalador.p": "Baixe, descompacte e dê dois cliques.", "conta.instalador.bt": "Windows e Mac",
      "conta.config": "Configurações da conta", "conta.config.nome": "Nome", "conta.salvar": "Salvar", "conta.salvo": "Salvo ✓",
      "conta.pagamento": "Cartão, faturas e assinatura", "conta.pagamento.bt": "Gerenciar pagamento", "conta.pagamento.nota": "Abre o portal da Stripe: trocar o cartão, ver e baixar as faturas, cancelar a renovação do anual.",
      "conta.comunidade": "Comunidade", "conta.comunidade.p": "Dicas, dúvidas e fluxos de quem usa o Spark.", "conta.post": "Compartilhe uma dica ou pergunte algo", "conta.publicar": "Publicar", "conta.membro": "Membro",
      "conta.em.breve": "As contas abrem em breve. Enquanto isso, fale com a gente para comprar.",
      "msg.confirme": "Conta criada! Abra o e-mail que enviamos e clique no link para confirmar.",
      "msg.esqueci.email": "Escreva o seu e-mail no campo acima e clique de novo.",
      "msg.esqueci.ok": "Se houver uma conta com esse e-mail, o link para criar uma senha nova chegou na caixa de entrada.",
      "msg.pago": "Pagamento recebido! A liberação leva alguns segundos: se o plano ainda não aparecer, atualize a página.",
      "msg.cancelado": "O pagamento foi cancelado. Nada foi cobrado.",
      "msg.pendente": "Pagamento em processamento. O plano é liberado sozinho assim que o pagamento for confirmado.",
      "erro.login": "E-mail ou senha errados.", "erro.confirmar": "Confirme o seu e-mail primeiro: o link chegou na sua caixa de entrada.",
      "erro.existe": "Já existe uma conta com esse e-mail. Use Entrar.", "erro.senha": "A senha precisa ter pelo menos 8 caracteres, com letras e números.",
      "erro.muitas": "Muitas tentativas. Espere um minuto e tente de novo.", "erro.rede": "Não consegui falar com o servidor. Confira a internet e tente de novo.",
      "erro.geral": "Algo deu errado. Tente de novo.",
    },
    en: {
      "meta.titulo": "Spark · Your AI, ready for your work",
      "meta.descricao": "Spark sets up your AI for the way you work in minutes: connectors, ready-made skills, themes and a home dashboard, installed in two clicks on Windows and Mac.",
      "nav.como": "How it works", "nav.recursos": "Features", "nav.planos": "Pricing", "nav.duvidas": "FAQ", "nav.entrar": "Sign in", "nav.sair": "Sign out", "nav.baixar": "Download",
      "baixar.etiqueta": "Download", "baixar.titulo": "Download the installer", "baixar.sub": "Unzip the file and open the installer with a double click. It installs whatever is missing and opens the assistant.",
      "baixar.win": "Download for Windows", "baixar.mac": "Download for Mac", "baixar.aviso.q": "Seeing a warning?",
      "baixar.win.aviso": "Windows may show \"Windows protected your PC\". Click More info, then Run anyway. Or, with no warning at all: open PowerShell, paste this command and press Enter.",
      "baixar.mac.aviso": "If your Mac says it can't open it, right-click the installer and choose Open. Or, with no warning at all: open Terminal, paste this command and press Enter.",
      "baixar.versao": "Version {versao} · updated {data}", "baixar.peso.win": "Windows 10 and 11 · {mb} MB", "baixar.peso.mac": "macOS (Apple Silicon and Intel) · {mb} MB",
      "bt.idioma": "Change language", "bt.tema.claro": "Use the light theme", "bt.tema.escuro": "Use the dark theme",
      "hero.selo": "✦ For people who want to really use AI, without the hassle",
      "hero.titulo": "Your AI, <em>ready for your work</em> in minutes",
      "hero.lead": "Spark asks how you work and sets up your AI with what makes sense: connectors, ready-made skills, your own look and a home dashboard. Two clicks on Windows or Mac. Nothing is installed without your OK.",
      "hero.cta": "Get Spark ✦", "hero.cta2": "See how it works",
      "hero.ias": "Works with Claude today · ChatGPT, Gemini and Cursor coming soon",
      "num.conectores": "connectors and tools", "num.habilidades": "ready-made skills", "num.temas": "visual themes", "num.idiomas": "languages",
      "como.etiqueta": "How it works", "como.titulo": "From download to getting work done", "como.sub": "You tell it how you work. Spark handles the technical part.",
      "como.1.t": "Download and open", "como.1.p": "The installer prepares your computer, installs your AI through its official installer and opens the sign-in. Windows and Mac.",
      "como.2.t": "Tell it how you work", "como.2.p": "Your field, tasks, tools and budget. Spark only recommends what fits you.",
      "como.3.t": "Pick your look and skills", "como.3.p": "Theme, animated background or your own photo, home dashboard and the skills that make sense. All with a preview.",
      "como.4.t": "Install in one click", "como.4.p": "Automatic items install on their own; keys and sign-ins come with a step-by-step guide. Help is one click away.",
      "rec.etiqueta": "Features", "rec.titulo": "Everything your AI needs to get to work",
      "rec.1.t": "The right connectors", "rec.1.p": "Gmail, Drive, Notion, Canva, Figma, Adobe, WhatsApp Business, Meta Ads, Stripe, GitHub and 90+ more.",
      "rec.2.t": "29 ready-made skills", "rec.2.p": "Video scripts, captions, carousels, emails, proposals, pricing, WhatsApp bots, study, routines and much more.",
      "rec.3.t": "An AI that looks like you", "rec.3.p": "10 themes, 5 with animated backgrounds, your own photo as a background and message styles.",
      "rec.4.t": "Today dashboard", "rec.4.p": "Quick request, shortcuts, your skills, usage limits, projects, reminders and the command guide.",
      "rec.5.t": "Spend less of your limit", "rec.5.p": "Five saving levels, from light to extreme. Spark only turns on what is worth it.",
      "rec.6.t": "Community", "rec.6.p": "A board and group of Spark users: tips, ready-made workflows and help from people who have been there.",
      "temas.etiqueta": "Themes", "temas.titulo": "Pick the mood of your AI", "temas.tema": "theme",
      "planos.etiqueta": "Pricing", "planos.titulo": "Simple pricing, no surprises", "planos.sub": "Both plans include the platform, connectors, skills, updates and the members area with the community.",
      "plano.anual": "Yearly", "plano.anual.preco": "R$ 99.90<small> /year</small>", "plano.anual.eq": "Brazilian reais · under R$ 8.50 a month",
      "plano.anual.1": "Windows and Mac installer", "plano.anual.2": "104 connectors and 29 skills", "plano.anual.3": "Themes, dashboard and 10 languages", "plano.anual.4": "Updates all year", "plano.anual.5": "Community and support",
      "plano.anual.cta": "Subscribe yearly",
      "plano.vit": "Lifetime", "plano.vit.fita": "Best value", "plano.vit.preco": "R$ 499<small> once</small>", "plano.vit.eq": "pay once, use forever",
      "plano.vit.1": "Everything in Yearly", "plano.vit.2": "All future updates", "plano.vit.3": "New AIs, connectors and skills at no extra cost", "plano.vit.4": "Community forever", "plano.vit.5": "Priority support",
      "plano.vit.cta": "Get lifetime ✦",
      "planos.garantia": "Secure payment by Stripe · credit card · cancel the yearly plan anytime.",
      "faq.etiqueta": "FAQ", "faq.titulo": "Frequently asked questions",
      "faq.1.q": "Do I need to know how to code?", "faq.1.a": "No. Spark asks how you work in plain language and installs the rest. Every step is explained and help is always one click away.",
      "faq.2.q": "Which AIs does it work with?", "faq.2.a": "Today Spark sets up Claude (the Pro or Max plans get the most out of it). ChatGPT, Gemini and Cursor are coming: you pick the AI and Spark sets it up for you. Existing customers get them at no extra cost.",
      "faq.3.q": "Are my passwords and keys safe?", "faq.3.a": "They stay on your computer: Spark never asks for keys in a chat and sends nothing to our server. It only stores your account (email, name and plan).",
      "faq.4.q": "Does it work on Mac?", "faq.4.a": "Yes: there is an installer for Windows (Spark para Windows.exe) and one for Mac (Spark para Mac.command).",
      "faq.5.q": "What happens when the yearly plan ends?", "faq.5.a": "Everything already installed keeps working. You just stop getting updates and community access until you renew.",
      "faq.6.q": "Can I change my choices later?", "faq.6.a": "Yes: open the Spark assistant again to change the theme, skills and connectors whenever you want.",
      "fim.titulo": "We got you. ✦", "fim.lead": "Your AI, ready and your way, in minutes.", "fim.cta": "Choose my plan", "fim.cta2": "I'm already a customer",
      "rodape.dir": "© 2026 Spark", "rodape.aviso": "Spark is independent and not affiliated with Anthropic, OpenAI, Google or Cursor.",
      "conta.titulo": "Spark · Your account",
      "conta.entrar.titulo": "Sign in to Spark", "conta.entrar.sub": "To subscribe, download and join the community.",
      "conta.aba.entrar": "Sign in", "conta.aba.criar": "Create account",
      "conta.nome": "What should we call you", "conta.email": "you@email.com", "conta.senha": "Password", "conta.criar": "Create account",
      "conta.esqueci": "Forgot password", "conta.ou": "or continue with", "conta.google": "Continue with Google", "conta.rede": "Continue with {rede}", "erro.rede.social": "Couldn't sign in with {rede}. Try again or use your email.",
      "conta.senha.titulo": "Create a new password", "conta.senha.nova": "New password (8+ characters)", "conta.senha.salvar": "Save and sign in",
      "conta.ola": "Hi,", "conta.plano": "Your plan", "conta.sem.plano": "You don't have a plan yet.", "conta.vitalicio": "Lifetime ✦ access forever.", "conta.anual.ate": "Yearly, active until {data}.",
      "conta.comprar.anual": "Yearly · R$ 99.90/year", "conta.comprar.vit": "Lifetime · R$ 499", "conta.renovar": "Renew yearly · R$ 99.90",
      "conta.meio": "How would you like to pay?", "conta.meio.br": "<b>Brazil</b> · Pix, boleto or card in up to 12 installments <small>(Mercado Pago)</small>", "conta.meio.int": "<b>International</b> · card from any country <small>(Stripe)</small>",
      "conta.nota.stripe": "Credit card from any country (Visa, Mastercard, American Express and more). The yearly plan renews automatically; cancel anytime in Settings. Card details are entered on the payment page and never pass through Spark.",
      "conta.nota.mp": "Pix, boleto or card in up to 12 installments. With Mercado Pago the yearly plan does not renew on its own: renew here when it is about to expire. Card details are entered on the payment page and never pass through Spark.",
      "conta.instalador": "Installer", "conta.instalador.p": "Download, unzip and double-click.", "conta.instalador.bt": "Windows and Mac",
      "conta.config": "Account settings", "conta.config.nome": "Name", "conta.salvar": "Save", "conta.salvo": "Saved ✓",
      "conta.pagamento": "Card, invoices and subscription", "conta.pagamento.bt": "Manage billing", "conta.pagamento.nota": "Opens the Stripe portal: change your card, view and download invoices, cancel the yearly renewal.",
      "conta.comunidade": "Community", "conta.comunidade.p": "Tips, questions and workflows from Spark users.", "conta.post": "Share a tip or ask something", "conta.publicar": "Post", "conta.membro": "Member",
      "conta.em.breve": "Accounts open soon. Meanwhile, contact us to buy.",
      "msg.confirme": "Account created! Open the email we sent and click the link to confirm.",
      "msg.esqueci.email": "Type your email in the field above and click again.",
      "msg.esqueci.ok": "If there is an account with that email, the link to create a new password is in your inbox.",
      "msg.pago": "Payment received! Activation takes a few seconds: if the plan doesn't show yet, refresh the page.",
      "msg.cancelado": "The payment was cancelled. You were not charged.",
      "msg.pendente": "Payment processing. Your plan activates on its own as soon as the payment is confirmed.",
      "erro.login": "Wrong email or password.", "erro.confirmar": "Confirm your email first: the link is in your inbox.",
      "erro.existe": "An account with this email already exists. Use Sign in.", "erro.senha": "The password needs at least 8 characters, with letters and numbers.",
      "erro.muitas": "Too many attempts. Wait a minute and try again.", "erro.rede": "Couldn't reach the server. Check your connection and try again.",
      "erro.geral": "Something went wrong. Please try again.",
    },
  }

  const salvo = localStorage.getItem("spark-idioma")
  let idioma = salvo === "pt" || salvo === "en" ? salvo : (navigator.language || "en").toLowerCase().startsWith("pt") ? "pt" : "en"
  const temaSalvo = localStorage.getItem("spark-tema")
  let tema = temaSalvo === "claro" || temaSalvo === "escuro" ? temaSalvo : "escuro"
  document.documentElement.dataset.tema = tema

  window.t = (chave, vars) => {
    let s = (TEXTOS[idioma] && TEXTOS[idioma][chave]) ?? TEXTOS.pt[chave] ?? chave
    for (const [k, v] of Object.entries(vars || {})) s = s.replace(`{${k}}`, v)
    return s
  }
  window.idiomaSpark = () => idioma

  function aplicar() {
    document.documentElement.lang = idioma === "pt" ? "pt-BR" : "en"
    document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t) })
    document.querySelectorAll("[data-t-html]").forEach((el) => { el.innerHTML = t(el.dataset.tHtml) })
    document.querySelectorAll("[data-t-attr]").forEach((el) => {
      for (const par of el.dataset.tAttr.split(";")) { const [attr, chave] = par.split(":"); el.setAttribute(attr, t(chave)) }
    })
    const tituloChave = document.body?.dataset.titulo
    if (tituloChave) document.title = t(tituloChave)
    const desc = document.querySelector('meta[name="description"]')
    if (desc && document.body?.dataset.descricao) desc.content = t(document.body.dataset.descricao)
    const bi = document.getElementById("trocar-idioma")
    if (bi) { bi.querySelector("span").textContent = idioma.toUpperCase(); bi.setAttribute("aria-label", t("bt.idioma")); bi.title = t("bt.idioma") }
    const bt = document.getElementById("trocar-tema")
    if (bt) { const r = tema === "escuro" ? t("bt.tema.claro") : t("bt.tema.escuro"); bt.setAttribute("aria-label", r); bt.title = r }
    document.dispatchEvent(new CustomEvent("spark-idioma"))
  }

  document.addEventListener("DOMContentLoaded", () => {
    aplicar()
    document.getElementById("trocar-idioma")?.addEventListener("click", () => {
      idioma = idioma === "pt" ? "en" : "pt"
      localStorage.setItem("spark-idioma", idioma)
      aplicar()
    })
    document.getElementById("trocar-tema")?.addEventListener("click", () => {
      tema = tema === "escuro" ? "claro" : "escuro"
      localStorage.setItem("spark-tema", tema)
      document.documentElement.dataset.tema = tema
      aplicar()
    })
  })
})()
