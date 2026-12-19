// Contas do Spark (Supabase). A chave publicável pode ficar no site: quem protege os dados é a RLS do banco.
// Vazio = contas "em breve". Preencha com o endereço e a chave publicável do projeto (Settings > API Keys).
window.SPARK_SUPABASE = {
  url: "https://zzfzdrzopmkmuonccqvc.supabase.co",
  chave: "sb_publishable_aBfHmmaQ2ZmAMCO6nvtKVg_1yaafJvo",
  mercadopago: false, // true para oferecer Pix, boleto e cartão em até 12x pelo Mercado Pago (precisa dos segredos MP_*)
  conectorId: "5a10aa0a-ead9-43ef-860f-339c1aaba819", // o Claude em Authentication > OAuth Apps (público, não é senha)
  nuvem: false, // true quando o agente na nuvem (função "agente-nuvem") estiver ligado; ver supabase/AGENTE.md
  contato: "", // e-mail de contato e privacidade (LGPD), mostrado nas páginas de privacidade e termos
}
