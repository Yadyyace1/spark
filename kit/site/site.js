// Spark: faíscas no fundo, aparecer ao rolar e a vitrine de temas.
(() => {
  const ceu = document.querySelector(".ceu")
  if (ceu && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (let i = 0; i < 22; i++) {
      const f = document.createElement("i")
      f.style.left = `${Math.random() * 100}%`
      f.style.animationDuration = `${14 + Math.random() * 18}s`
      f.style.animationDelay = `${-Math.random() * 30}s`
      const t = 6 + Math.random() * 12
      f.style.width = f.style.height = `${t}px`
      ceu.appendChild(f)
    }
  }
  const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visivel"); obs.unobserve(e.target) } }), { threshold: 0.12 })
  document.querySelectorAll(".revela").forEach((el) => obs.observe(el))

  const TEMAS = [
    ["Âmbar", "#17130e", "#f3e9da", "#d98a1c"], ["Synthwave", "#120b1f", "#f6ecff", "#ff4fd8"], ["Floresta", "#0f1712", "#e6f1e9", "#3f8f5a"],
    ["Oceano", "#0b1520", "#e4f0fa", "#2b8fd6"], ["Caderno", "#efe6d3", "#2a241d", "#2f5d8c"], ["Grafite", "#141414", "#ededed", "#6e8efb"],
    ["Azul Royal", "#0e1230", "#eef1ff", "#2b4bc7"], ["Aurora", "#071419", "#e3f4f1", "#2bbf8f"], ["Noite estrelada", "#080b1d", "#eceeff", "#7c8cff"], ["Spark", "#141210", "#f5ecdf", "#e0a33b"],
  ]
  const caixa = document.getElementById("temas")
  if (caixa) {
    for (const [nome, fundo, texto, destaque] of TEMAS) {
      const d = document.createElement("div")
      d.className = "tema"
      d.style.background = `linear-gradient(160deg, ${fundo}, ${fundo}ee)`
      d.style.color = texto
      // Uma telinha do app com o tema: barra lateral, mensagens e a caixa de escrever.
      d.innerHTML = `<div class="mini-app"><div class="mini-lado" style="background:${texto}12"><i style="background:${destaque}"></i><i style="background:${texto}33"></i><i style="background:${texto}22"></i></div>`
        + `<div class="mini-chat"><em style="background:${texto}1c"></em><em class="eu" style="background:${destaque}"></em><em class="curta" style="background:${texto}1c"></em><div class="mini-caixa" style="border-color:${texto}38"><i style="background:${destaque}"></i></div></div></div>`
        + `<b></b><span data-t="temas.tema"></span>`
      d.querySelector("b").dataset.nome = nome
      caixa.appendChild(d)
    }
    // Nomes dos temas no idioma escolhido (os que mudam do português para o inglês).
    const EN = { "Âmbar": "Amber", "Floresta": "Forest", "Oceano": "Ocean", "Caderno": "Notebook", "Grafite": "Graphite", "Azul Royal": "Royal Blue", "Noite estrelada": "Starry Night" }
    const nomear = () => caixa.querySelectorAll(".tema").forEach((d) => {
      const b = d.querySelector("b")
      b.textContent = window.idiomaSpark?.() === "en" ? (EN[b.dataset.nome] ?? b.dataset.nome) : b.dataset.nome
      d.querySelector("span").textContent = window.t ? t("temas.tema") : ""
    })
    nomear()
    document.addEventListener("spark-idioma", nomear)
  }
})()

// Botões de baixar: versão e tamanho vêm de baixar/versao.json (gerado junto com os zips).
;(() => {
  const v = document.getElementById("versao-atual")
  if (!v) return
  fetch("baixar/versao.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((info) => {
    if (!info) return
    const mostrar = () => {
      const local = window.idiomaSpark?.() === "en" ? "en-US" : "pt-BR"
      v.textContent = window.t("baixar.versao", { versao: info.versao, data: new Date(info.data + "T12:00").toLocaleDateString(local) })
      document.getElementById("peso-windows").textContent = window.t("baixar.peso.win", { mb: info.windows_mb })
      document.getElementById("peso-mac").textContent = window.t("baixar.peso.mac", { mb: info.mac_mb })
    }
    mostrar()
    document.addEventListener("spark-idioma", mostrar)
  }).catch(() => {})
})()

// Página inicial: demonstração, faixa de ferramentas, sem × com o Spark, trilha e luz nos cartões.
;(() => {
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches

  // Baixar: o botão principal já vem com o sistema de quem visita (Mac ou Windows); o outro vira um link discreto.
  const principal = document.getElementById("bt-principal"), outro = document.getElementById("bt-outro"), pos = document.getElementById("pos-baixar")
  if (principal && outro) {
    const ehMac = /Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent)
    if (ehMac) {
      const MAC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.6zM14.2 5.6c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3z" /></svg>'
      principal.href = "baixar/Spark-Mac.zip"; principal.dataset.so = "mac"
      principal.innerHTML = `${MAC}<span data-t="baixar.mac">Baixar grátis para Mac</span>`
      outro.href = "baixar/Spark-Windows.zip"; outro.dataset.so = "win"; outro.dataset.t = "baixar.outro.win"
    }
    // Depois de clicar: a instrução curta de descompactar (e o aviso do sistema) aparece só aí.
    let ultimo = ""
    const mostrar = () => { if (ultimo) { pos.textContent = window.t(`baixar.pos.${ultimo}`); pos.classList.remove("oculto") } }
    for (const a of [principal, outro]) a.addEventListener("click", () => { ultimo = a.dataset.so; mostrar() })
    document.addEventListener("spark-idioma", mostrar)
  }

  // Aviso de cookies (só o essencial; some depois do "Entendi").
  const cookies = document.getElementById("cookies")
  if (cookies && !localStorage.getItem("spark-cookies")) {
    setTimeout(() => cookies.classList.remove("oculto"), 1200)
    document.getElementById("cookies-ok").addEventListener("click", () => { localStorage.setItem("spark-cookies", "ok"); cookies.classList.add("oculto") })
  }

  // Demonstração: cada etapa gira e fica pronta, e a barra enche; no fim, recomeça.
  const lista = document.querySelectorAll(".demo-lista li")
  const barra = document.querySelector(".demo-progresso")
  if (lista.length && barra) {
    let passo = 0
    const mostrar = () => {
      lista.forEach((li, i) => {
        li.classList.toggle("feito", i < passo)
        li.classList.toggle("rodando", i === passo && passo < lista.length)
      })
      barra.style.setProperty("--p", `${(passo / lista.length) * 100}%`)
    }
    if (calmo) { passo = lista.length; mostrar() }
    else {
      const andar = () => {
        mostrar()
        const fim = passo >= lista.length
        setTimeout(() => { passo = fim ? 0 : passo + 1; andar() }, fim ? 3200 : passo === 0 ? 900 : 1100)
      }
      setTimeout(andar, 900)
    }
  }

  // Faixa: os nomes vão duas vezes para a volta não ter emenda.
  const itens = document.querySelector(".faixa-itens")
  if (itens) itens.innerHTML += itens.innerHTML

  // Sem × com o Spark: alterna sozinho até a pessoa clicar.
  const contraste = document.getElementById("contraste")
  if (contraste) {
    const botoes = contraste.querySelectorAll(".chave button")
    const virar = (lado) => {
      contraste.dataset.lado = lado
      botoes.forEach((b) => { b.classList.toggle("on", b.dataset.lado === lado); b.setAttribute("aria-selected", b.dataset.lado === lado) })
    }
    virar("sem")
    let auto = calmo ? null : setInterval(() => virar(contraste.dataset.lado === "sem" ? "com" : "sem"), 3800)
    botoes.forEach((b) => b.addEventListener("click", () => { clearInterval(auto); auto = null; virar(b.dataset.lado) }))
  }

  // Planos: Pro mensal ou anual.
  const ciclo = document.getElementById("ciclo"), cartoes = document.getElementById("planos-cartoes")
  if (ciclo && cartoes) ciclo.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    cartoes.dataset.ciclo = b.dataset.ciclo
    ciclo.querySelectorAll("button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b) })
  }))

  // Trilha do como funciona: a linha se desenha quando aparece.
  const trilha = document.getElementById("trilha")
  if (trilha) new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { trilha.classList.add("desenhada"); o.disconnect() } }), { threshold: 0.4 }).observe(trilha)

  // Luz que segue o mouse nos cartões.
  document.querySelectorAll(".luz").forEach((el) => el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect()
    el.style.setProperty("--x", `${e.clientX - r.left}px`)
    el.style.setProperty("--y", `${e.clientY - r.top}px`)
  }))
})()
