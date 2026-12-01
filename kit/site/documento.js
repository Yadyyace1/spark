// Páginas de texto (privacidade, termos): e-mail de contato vindo de config.js e o fundo de faíscas.
;(() => {
  const email = (window.SPARK_SUPABASE || {}).contato || ""
  document.querySelectorAll(".contato").forEach((el) => {
    if (email) { const a = document.createElement("a"); a.href = `mailto:${email}`; a.textContent = email; el.replaceChildren(a) }
    else el.textContent = document.documentElement.lang === "en" ? "(coming soon)" : "(em breve)"
  })
})()
