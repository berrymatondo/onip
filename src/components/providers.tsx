"use client"

import { useEffect } from "react"
import { ThemeProvider } from "next-themes"
import { registerServiceWorker } from "@/lib/offline"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(registerServiceWorker, [])
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={200}>
        {children}
        <Toaster position="bottom-right" richColors closeButton mobileOffset={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }} />
      </TooltipProvider>
    </ThemeProvider>
  )
}
