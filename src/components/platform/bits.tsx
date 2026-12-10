"use client"

import Link from "next/link"
import { motion } from "motion/react"
import { ArrowUpRight, Banknote, Check, Download, Landmark, Smartphone, FileJson, FileSpreadsheet, FileText, Printer, Sheet } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import type { AgentStatut, CampagneStatut, Canal, LotStatut, Operateur, PaiementStatut, Zone, ZoneStatut } from "@/lib/types"
import { AGENT_STATUT, CAMPAGNE_STATUT, CANAUX, canalDetail, LOT_ETAPES, ROLES, LOT_STATUT, PAIEMENT_STATUT, ZONE_ORDER, ZONE_STATUT } from "@/lib/referentiels"
import { exportRows, FORMAT_INFO, FORMAT_ORDER, type Column, type ExportFormat } from "@/lib/export"
import { useCurrentUser } from "@/lib/store"
import { Fragment } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AnimatedNumber } from "./animated-number"
import { num } from "@/lib/format"

export function Pill({ tone, children, dot, className }: { tone: string; children: React.ReactNode; dot?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", tone, className)}>
      {dot && <span className="size-1.5 rounded-full" style={{ background: dot }} />}
      {children}
    </span>
  )
}

export const ZoneBadge = ({ s }: { s: ZoneStatut }) => <Pill tone={ZONE_STATUT[s].tone} dot={ZONE_STATUT[s].color}>{ZONE_STATUT[s].label}</Pill>
export const LotBadge = ({ s }: { s: LotStatut }) => (
  <Pill tone={LOT_STATUT[s].tone}>
    {s === "approuve_dg" && <span className="size-1.5 animate-ping rounded-full bg-current" />}
    {LOT_STATUT[s].label}
  </Pill>
)
export const PaiementBadge = ({ s }: { s: PaiementStatut }) => <Pill tone={PAIEMENT_STATUT[s].tone}>{PAIEMENT_STATUT[s].label}</Pill>
export const AgentBadge = ({ s }: { s: AgentStatut }) => <Pill tone={AGENT_STATUT[s].tone}>{AGENT_STATUT[s].label}</Pill>
export function CampagneBadge({ s }: { s: CampagneStatut }) {
  const m = CAMPAGNE_STATUT[s]
  return (
    <Pill tone={m.tone}>
      <span className={cn("size-1.5 rounded-full", m.dot, s === "en_cours" && "animate-pulse")} />
      {m.label}
    </Pill>
  )
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-azure">{eyebrow}</div>}
        <h1 className="text-[1.6rem] leading-tight font-bold sm:text-2xl md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, subtitle, actions, children, className }: { title?: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card-elevated min-w-0 p-4 sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-[min(12rem,100%)] flex-1">
            {title && <h2 className="font-heading text-base font-semibold">{title}</h2>}
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Kpi({
  icon: Icon, label, value, hint, accent, href, suffix, decimals, format, className,
}: { className?: string; icon: React.ElementType; label: string; value: number; hint?: React.ReactNode; accent: string; href?: string; suffix?: string; decimals?: number; format?: (n: number) => string }) {
  const body = (
    <>
      <div className={cn("absolute -top-8 -right-8 size-24 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-30", accent)} />
      <div className="flex items-start justify-between">
        <div className={cn("grid size-8 place-items-center rounded-lg text-white shadow-sm sm:size-10 sm:rounded-xl", accent)}>
          <Icon className="size-4 sm:size-[18px]" />
        </div>
        {href && <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />}
      </div>
      <div className="mt-3 font-heading text-[1.2rem] leading-tight font-bold tabular-nums sm:mt-4 sm:text-[1.7rem]">
        {format ? format(value) : <AnimatedNumber value={value} suffix={suffix} decimals={decimals} />}
      </div>
      <div className="mt-0.5 text-[13px] leading-snug font-medium sm:text-sm">{label}</div>
      {hint && <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground sm:text-xs">{hint}</div>}
    </>
  )
  const cls = cn("card-elevated group relative block min-w-0 overflow-hidden p-3.5 transition-transform sm:p-5 hover:-translate-y-0.5", className)
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function Empty({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text?: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-5" />
      </div>
      <div className="font-heading font-semibold">{title}</div>
      {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
    </div>
  )
}

export const FORMAT_ICON: Record<ExportFormat, { icon: React.ElementType; color: string }> = {
  xlsx: { icon: FileSpreadsheet, color: "text-emerald-600" },
  docx: { icon: FileText, color: "text-blue-600" },
  pdf: { icon: Printer, color: "text-red-600" },
  csv: { icon: Sheet, color: "text-slate-500" },
  json: { icon: FileJson, color: "text-amber-600" },
}

/** Lance un export (rapport Excel, Word, PDF ou données brutes) avec suivi et signature de l’auteur. */
export function useExport() {
  const user = useCurrentUser()
  return async <T,>(rows: T[], columns: Column<T>[], format: ExportFormat, meta: { name: string; title: string; subtitle?: string }) => {
    const f = FORMAT_INFO[format]
    const id = toast.loading(`Préparation de l’export ${f.label}…`, { description: meta.title })
    try {
      await exportRows(rows, columns, format, { ...meta, author: `${user.nom} — ${ROLES[user.role].label}` })
      toast.success(`Export ${f.label} généré`, { id, description: `${num(rows.length)} ligne(s) — ${meta.title}` })
    } catch (e) {
      toast.error(`Export ${f.label} impossible`, { id, description: e instanceof Error ? e.message : String(e) })
    }
  }
}

export function ExportMenu<T>({ rows, columns, name, title, subtitle, label = "Exporter", size = "lg" }: { rows: T[]; columns: Column<T>[]; name: string; title: string; subtitle?: string; label?: string; size?: "sm" | "lg" }) {
  const run = useExport()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size={size} className="rounded-xl">
          <Download /> {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs">
          {title} · {num(rows.length)} ligne{rows.length > 1 ? "s" : ""}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {FORMAT_ORDER.map((id, i) => {
          const f = FORMAT_INFO[id]
          const { icon: Icon, color } = FORMAT_ICON[id]
          return (
            <Fragment key={id}>
              {i === 3 && <DropdownMenuSeparator />}
              <DropdownMenuItem className="gap-3" disabled={!rows.length} onClick={() => run(rows, columns, id, { name, title, subtitle })}>
                <Icon className={cn("size-4", color)} />
                <span className="font-medium">{f.label}</span>
                <span className="ml-auto text-[10px] text-muted-foreground">{f.hint}</span>
              </DropdownMenuItem>
            </Fragment>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Barre empilée des statuts de zones : en préparation / en cours / terminée. */
export function ZoneStack({ zones, height = 10, showLegend = false }: { zones: Zone[]; height?: number; showLegend?: boolean }) {
  const total = zones.length || 1
  const counts = ZONE_ORDER.map((s) => ({ s, n: zones.filter((z) => z.statut === s).length }))
  return (
    <div>
      <div className="flex w-full gap-0.5 overflow-hidden rounded-full bg-muted" style={{ height }}>
        {counts.map(({ s, n }, i) =>
          n ? (
            <Tooltip key={s}>
              <TooltipTrigger asChild>
                <motion.div
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{ background: ZONE_STATUT[s].color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(n / total) * 100}%` }}
                  transition={{ duration: 0.8, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </TooltipTrigger>
              <TooltipContent>
                {ZONE_STATUT[s].label} : {n} zone{n > 1 ? "s" : ""}
              </TooltipContent>
            </Tooltip>
          ) : null
        )}
      </div>
      {showLegend && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          {counts.map(({ s, n }) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: ZONE_STATUT[s].color }} />
              {ZONE_STATUT[s].short} <b className="font-mono text-foreground">{n}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function LotStepper({ statut }: { statut: LotStatut }) {
  const ci = statut === "rejete" ? 0 : LOT_STATUT[statut].etape
  return (
    <div className="flex items-start">
      {LOT_ETAPES.map((e, i) => {
        const state = statut === "decaisse" || i < ci ? "done" : i === ci ? "current" : "todo"
        return (
          <div key={e.label} className="relative flex flex-1 flex-col items-center">
            {i > 0 && (
              <div className="absolute top-[13px] right-1/2 left-[-50%] h-[2px] bg-border">
                <motion.div className="h-full bg-brand-azure" initial={{ width: 0 }} animate={{ width: state !== "todo" ? "100%" : "0%" }} transition={{ duration: 0.4, delay: i * 0.06 }} />
              </div>
            )}
            <div
              className={cn(
                "relative z-10 grid size-7 place-items-center rounded-full border-2 text-[11px] font-bold",
                state === "done" && "border-brand-azure bg-brand-azure text-white",
                state === "current" && (statut === "rejete" ? "border-brand-red bg-card text-brand-red" : "border-brand-navy bg-card text-brand-navy dark:border-sky-300 dark:text-sky-200"),
                state === "todo" && "border-border bg-card text-muted-foreground"
              )}
            >
              {state === "current" && <span className="absolute inset-0 animate-ping rounded-full border-2 border-current opacity-30" />}
              {state === "done" ? <Check className="size-3.5" /> : i + 1}
            </div>
            <div className="mt-1.5 text-center">
              <div className={cn("text-[11px] leading-tight font-semibold", state === "todo" && "text-muted-foreground")}>{e.label}</div>
              <div className="text-[10px] leading-tight text-muted-foreground">{e.hint}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const p = name.split(" ")
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-secondary font-heading text-[11px] font-bold text-secondary-foreground", className)}>
      {(p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")}
    </span>
  )
}

export function Meter({ value, color = "var(--series-1)", className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value * 100)}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  )
}

export const CANAL_ICON: Record<Canal, React.ElementType> = { mobile_money: Smartphone, banque: Landmark, especes: Banknote }

/** Mode de règlement d’un paiement ou d’un agent : icône, canal et détail (opérateur, banque ou caisse). */
export function CanalTag({ x, sub, className }: { x: { canal: Canal; operateur?: Operateur; banque?: string; compte?: string; caisse?: string }; sub?: React.ReactNode; className?: string }) {
  const Icon = CANAL_ICON[x.canal]
  return (
    <span className={cn("inline-flex min-w-0 items-start gap-1.5 text-xs", className)}>
      <Icon className="mt-0.5 size-3.5 shrink-0" style={{ color: CANAUX[x.canal].color }} />
      <span className="min-w-0">
        <span className="block truncate">{x.canal === "mobile_money" ? canalDetail(x) : CANAUX[x.canal].short}</span>
        {(x.canal !== "mobile_money" || sub) && <span className="block truncate text-[10px] text-muted-foreground">{x.canal === "mobile_money" ? sub : canalDetail(x)}</span>}
      </span>
    </span>
  )
}
