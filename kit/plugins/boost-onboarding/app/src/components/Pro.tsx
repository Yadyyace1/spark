import { Crown, Lock } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { usePlano, type EstadoPlano } from "@/lib/planos"

/** Selo "Pro" com cadeado, nos itens que o plano grátis não instala. */
export function SeloPro({ className }: { className?: string }) {
  return <Badge variant="outline" className={cn("gap-1 border-primary/50 text-primary", className)}><Lock className="size-3" /> Pro</Badge>
}

/** Aviso de quando a pessoa tenta marcar algo do Pro no plano grátis. */
export function avisarPro(p: EstadoPlano, oque = "Isso") {
  toast(`${oque} é do Spark Pro`, {
    description: "O grátis deixa a sua IA pronta e com a sua cara. O Pro coloca ela para trabalhar no seu negócio: habilidades do seu ofício, todos os conectores e a economia completa.",
    action: { label: "Ver o Pro", onClick: p.assinar },
    duration: 7000,
  })
}

/** Selo do plano no topo: "Grátis · Assinar o Pro" ou "Pro". */
export function SeloPlano() {
  const p = usePlano()
  if (!p.nome) return null
  if (p.pro) return <Badge className="gap-1"><Crown className="size-3" /> {p.nome === "vitalicio" ? "Vitalício" : "Pro"}</Badge>
  return (
    <span className="hidden items-center gap-2 sm:flex">
      <Badge variant="secondary">Grátis</Badge>
      <Button size="sm" variant="outline" className="h-7 border-primary/50 text-primary" onClick={p.assinar}><Crown /> Assinar o Pro</Button>
    </span>
  )
}
