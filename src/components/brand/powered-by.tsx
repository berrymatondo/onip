import { cn } from "@/lib/utils"

/** Signature de l’intégrateur, affichée en bas de chaque page (et à l’impression). */
export function PoweredBy({ className }: { className?: string }) {
  return (
    <p className={cn("text-[11px] tracking-wide text-muted-foreground", className)}>
      Powered by <span className="font-semibold text-foreground">Emergence RDC</span>
    </p>
  )
}
