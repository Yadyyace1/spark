import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ExternalLink, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { LogoSpark } from "./Logo"
import { SeletorIdioma } from "./SeletorIdioma"

export type Conta = { id: string; email: string; nome: string; avatar: string; idioma: string; criado_em: string }
export type ConfigContas = { supabase?: { url: string; chave: string }; site?: string }

/** Cliente do Supabase das contas do Spark. A sessão fica só nesta aba (sessionStorage). */
export function criarCliente(cfg: ConfigContas): SupabaseClient | null {
  if (!cfg.supabase?.url || !cfg.supabase?.chave) return null
  return createClient(cfg.supabase.url, cfg.supabase.chave, {
    auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
}

/** Conta de quem está logado (dados do Auth + perfil), ou null. */
export async function lerConta(sb: SupabaseClient): Promise<Conta | null> {
  const { data } = await sb.auth.getUser()
  const u = data.user
  if (!u) return null
  const { data: p } = await sb.from("perfis").select("nome, avatar, idioma, criado_em").eq("id", u.id).maybeSingle()
  return { id: u.id, email: u.email ?? "", nome: p?.nome ?? "", avatar: p?.avatar ?? "", idioma: p?.idioma ?? "pt", criado_em: p?.criado_em ?? u.created_at }
}

function emPortugues(m: string): string {
  if (/invalid login credentials/i.test(m)) return "E-mail ou senha errados."
  if (/email not confirmed/i.test(m)) return "Confirme o seu e-mail primeiro: o link chegou na sua caixa de entrada."
  if (/already registered|already exists/i.test(m)) return "Já existe uma conta com esse e-mail. Use Entrar."
  if (/password should be|weak password/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números."
  if (/rate limit|too many/i.test(m)) return "Muitas tentativas. Espere um minuto e tente de novo."
  if (/failed to fetch|network/i.test(m)) return "Não consegui falar com o servidor do Spark. Confira a internet e tente de novo."
  return m || "Algo deu errado. Tente de novo."
}

/** Tela de entrada: aparece antes das configurações quando o Spark tem contas (Supabase) configuradas. */
export function Entrar({ sb, site, entrou }: { sb: SupabaseClient; site?: string; entrou: (c: Conta) => void }) {
  const [modo, setModo] = useState<"entrar" | "criar">("entrar")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [nome, setNome] = useState("")
  const [erro, setErro] = useState("")
  const [aviso, setAviso] = useState("")
  const [enviando, setEnviando] = useState(false)
  const paginaConta = site ? `${site.replace(/\/$/, "")}/conta.html` : ""

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setErro("")
    setAviso("")
    setEnviando(true)
    try {
      if (modo === "criar") {
        const idioma = localStorage.getItem("spark-idioma") ?? "pt"
        const { data, error } = await sb.auth.signUp({
          email, password: senha,
          options: { data: { nome: nome.trim(), idioma }, ...(paginaConta ? { emailRedirectTo: paginaConta } : {}) },
        })
        if (error) throw error
        if (!data.session) { setAviso("Conta criada! Abra o e-mail que enviamos, clique no link para confirmar e depois entre aqui."); setModo("entrar"); return }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      }
      const c = await lerConta(sb)
      if (c) entrou(c)
    } catch (err) {
      setErro(emPortugues((err as Error).message))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="relative w-full max-w-sm space-y-6 rounded-3xl border bg-card/80 p-8 shadow-2xl shadow-black/40 backdrop-blur">
        <SeletorIdioma className="absolute right-3 top-3" />
        <div className="space-y-3 text-center">
          <LogoSpark className="mx-auto size-14" />
          <h1 className="text-2xl font-semibold tracking-tight">{modo === "entrar" ? "Entrar no Spark" : "Criar sua conta"}</h1>
          <p className="text-sm text-muted-foreground">{modo === "entrar" ? "Entre para configurar o seu Claude." : "Leva um minuto. Depois é só configurar."}</p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border p-1" role="tablist">
          {(["entrar", "criar"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={modo === m} onClick={() => { setModo(m); setErro(""); setAviso("") }}
              className={cn("flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm transition-colors", modo === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {m === "entrar" ? <LogIn className="size-4" /> : <UserPlus className="size-4" />} {m === "entrar" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>

        <form className="space-y-3" onSubmit={enviar}>
          <AnimatePresence initial={false}>
            {modo === "criar" && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como quer ser chamado" autoComplete="nickname" maxLength={60} className="h-11" aria-label="Nome" />
              </motion.div>
            )}
          </AnimatePresence>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" autoComplete="email" className="h-11" aria-label="E-mail" />
          <Input type="password" required minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder={modo === "criar" ? "Senha (8 ou mais caracteres)" : "Senha"}
            autoComplete={modo === "criar" ? "new-password" : "current-password"} className="h-11" aria-label="Senha" />
          {erro && <p className="text-sm text-destructive" role="alert">{erro}</p>}
          {aviso && <p className="text-sm text-primary" role="status">{aviso}</p>}
          <Button type="submit" className="h-11 w-full" disabled={enviando}>
            {enviando ? <Loader2 className="animate-spin" /> : modo === "entrar" ? <LogIn /> : <UserPlus />} {modo === "entrar" ? "Entrar" : "Criar conta e continuar"}
          </Button>
        </form>

        {paginaConta && (
          <div className="flex justify-between text-xs">
            <a className="text-muted-foreground underline hover:text-foreground" href={paginaConta} target="_blank" rel="noopener">Esqueci a senha</a>
            <a className="inline-flex items-center gap-1 text-muted-foreground underline hover:text-foreground" href={paginaConta} target="_blank" rel="noopener">Planos e pagamento <ExternalLink className="size-3" /></a>
          </div>
        )}

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          A senha vai protegida (HTTPS) e fica guardada só como código embaralhado. As chaves dos seus conectores nunca saem do seu computador.
        </p>
      </motion.div>
    </div>
  )
}
