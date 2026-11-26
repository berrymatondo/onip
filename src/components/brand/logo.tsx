import { cn } from "@/lib/utils"

/** Emblème de la plateforme : repère d’adresse (épingle) posé sur une ligne aux couleurs de la RDC. */
export function LogoMark({ className, tile = false }: { className?: string; tile?: boolean }) {
  const mark = (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("size-9", !tile && className)}>
      <defs>
        <linearGradient id="onip-pin" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3b8dff" />
          <stop offset="1" stopColor="#0a3a9e" />
        </linearGradient>
      </defs>
      <path d="M20 4c-6.4 0-11.5 5-11.5 11.3C8.5 23.8 20 34 20 34s11.5-10.2 11.5-18.7C31.5 9 26.4 4 20 4z" fill="url(#onip-pin)" />
      <circle cx="20" cy="15.5" r="4.6" fill="#fff" />
      <path d="M17.6 15.5h4.8M20 13.1v4.8" stroke="#0a2a6b" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="7" y="35.5" width="26" height="2.2" rx="1.1" fill="#f5c518" />
      <rect x="21" y="35.5" width="5" height="2.2" fill="#ce1021" />
    </svg>
  )
  if (!tile) return mark
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-black/5", className)}>
      {mark}
    </span>
  )
}

export function Logo({ className, tone = "default", subtitle = true }: { className?: string; tone?: "default" | "light"; subtitle?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark tile={tone === "light"} />
      <div className="leading-none">
        <div className={cn("font-heading text-[1.35rem] font-extrabold tracking-tight", tone === "light" ? "text-white" : "text-brand-navy dark:text-white")}>
          ONIP<span className="text-brand-gold">.</span>
        </div>
        {subtitle && (
          <div className={cn("mt-1 text-[0.58rem] font-semibold uppercase tracking-[0.2em]", tone === "light" ? "text-white/60" : "text-muted-foreground")}>
            Pilotage · Adressage
          </div>
        )}
      </div>
    </div>
  )
}
