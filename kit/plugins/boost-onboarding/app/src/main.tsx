import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { MotionConfig } from "motion/react"
import "./index.css"
import App from "./App.tsx"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { Abertura } from "@/components/Abertura"

// MotionConfig "user": quem pede menos movimento no sistema (prefers-reduced-motion) não vê deslizes nem zooms.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <App />
        <Abertura />
        <Toaster position="bottom-center" />
      </TooltipProvider>
    </MotionConfig>
  </StrictMode>,
)
