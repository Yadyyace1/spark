import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Faisca, LogoSpark } from "./Logo"

const CHAVE = "spark-abertura-vista"
const DURACAO_MS = 2300
// Oito faíscas pequenas que saem do logo, em volta.
const FAISCAS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 - Math.PI / 2
  const r = i % 2 ? 92 : 128
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, tam: i % 2 ? 10 : 16 }
})

const semMovimento = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * Animação de abertura do assistente: o logo acende, solta faíscas e a tela aparece.
 * Uma vez por sessão do navegador; some com clique, Esc, Enter ou espaço. Quem pede menos movimento
 * no sistema (prefers-reduced-motion) não vê a animação: o assistente abre direto.
 */
export function Abertura() {
  const [aberta, setAberta] = useState(() => !sessionStorage.getItem(CHAVE) && !semMovimento())

  useEffect(() => {
    if (!aberta) return
    sessionStorage.setItem(CHAVE, "1")
    const t = setTimeout(() => setAberta(false), DURACAO_MS)
    const pular = (e: KeyboardEvent) => { if (["Escape", "Enter", " "].includes(e.key)) setAberta(false) }
    window.addEventListener("keydown", pular)
    return () => { clearTimeout(t); window.removeEventListener("keydown", pular) }
  }, [aberta])

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div
          key="abertura"
          aria-hidden="true"
          onClick={() => setAberta(false)}
          className="fixed inset-0 z-[100] grid cursor-pointer place-items-center overflow-hidden bg-background"
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
        >
          <div className="relative flex flex-col items-center">
            <div className="relative grid size-40 place-items-center">
              <motion.div
                className="absolute size-72 rounded-full bg-primary/20 blur-3xl"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1.1 }}
                transition={{ duration: 1.1, ease: "easeOut" }}
              />
              <motion.div
                className="absolute size-24 rounded-[28%] border-2 border-primary/60"
                initial={{ opacity: 0, scale: 1 }}
                animate={{ opacity: [0, 0.8, 0], scale: [1, 1.6, 3.2] }}
                transition={{ duration: 1.2, delay: 0.35, ease: "easeOut" }}
              />
              {FAISCAS.map((f, i) => (
                <motion.span
                  key={i}
                  className="absolute text-primary"
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
                  animate={{ opacity: [0, 1, 0], x: f.x, y: f.y, scale: [0, 1, 0.4], rotate: 90 }}
                  transition={{ duration: 1, delay: 0.42 + i * 0.03, ease: "easeOut" }}
                >
                  <Faisca style={{ width: f.tam, height: f.tam }} />
                </motion.span>
              ))}
              <motion.div
                initial={{ opacity: 0, scale: 0.3, rotate: -25 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 180, damping: 14 }}
              >
                <LogoSpark className="size-24 drop-shadow-[0_0_30px_rgba(224,163,59,0.45)]" />
              </motion.div>
            </div>
            <motion.p
              className="mt-6 text-3xl font-semibold tracking-tight"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.55, ease: "easeOut" }}
            >
              Spark
            </motion.p>
            <motion.p
              className="mt-2 text-muted-foreground"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.8, ease: "easeOut" }}
            >
              Vamos deixar o seu Claude pronto.
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
