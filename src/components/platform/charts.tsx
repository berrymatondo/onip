"use client"

import { useMemo } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { motion } from "motion/react"
import type { Activite, Paiement, Zone } from "@/lib/types"
import { CANAL_ORDER, CANAUX, OPERATEURS, ZONE_STATUT } from "@/lib/referentiels"
import { fmtAxe, fmtDate, num, fmtMontant } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Tooltip as UiTooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const axis = { fontSize: 10, fill: "var(--axis-ink)" }

function Legend({ items }: { items: { label: string; color: string; kind?: "line" | "box" }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      {items.map((s) => (
        <span key={s.label} className="flex items-center gap-1.5">
          <span className={s.kind === "box" ? "size-2.5 rounded-sm" : "h-[3px] w-4 rounded-full"} style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  )
}

/** Ménages recensés par jour (série unique : le titre du panneau la nomme). */
export function ActivityChart({ activites, days = 30 }: { activites: Activite[]; days?: number }) {
  const data = useMemo(() => {
    const map = new Map<string, { menages: number; adresses: number }>()
    activites.forEach((a) => {
      const m = map.get(a.date) ?? { menages: 0, adresses: 0 }
      m.menages += a.menages
      m.adresses += a.adresses
      map.set(a.date, m)
    })
    const out: { date: string; label: string; menages: number; adresses: number }[] = []
    const today = new Date()
    for (let i = days; i >= 1; i--) {
      const d = new Date(today.getTime() - i * 86400000)
      const k = d.toISOString().slice(0, 10)
      out.push({ date: k, label: fmtDate(d, "d MMM"), ...(map.get(k) ?? { menages: 0, adresses: 0 }) })
    }
    return out
  }, [activites, days])
  const total = data.reduce((a, d) => a + d.menages, 0)

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-heading text-2xl font-bold tabular-nums">{num(total)}</span>
        <span className="text-xs text-muted-foreground">ménages recensés sur {days} jours</span>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="act-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid-line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} interval={Math.ceil(days / 8)} />
            <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
            <Tooltip
              cursor={{ stroke: "var(--axis-ink)", strokeWidth: 1, strokeDasharray: "3 3" }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
                    <div className="mb-1 font-semibold">{fmtDate(payload[0].payload.date, "EEEE d MMMM")}</div>
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-[var(--series-1)]" />
                      <span className="text-muted-foreground">Ménages recensés</span>
                      <span className="ml-auto pl-3 font-mono font-semibold">{num(payload[0].payload.menages)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-muted-foreground">
                      <span className="size-2" />
                      Adresses attribuées
                      <span className="ml-auto pl-3 font-mono font-semibold text-foreground">{num(payload[0].payload.adresses)}</span>
                    </div>
                  </div>
                ) : null
              }
            />
            <Area type="monotone" dataKey="menages" stroke="var(--series-1)" strokeWidth={2} fill="url(#act-fill)" isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

const PAY_SERIES = [
  { key: "paye", label: "Payé", color: "var(--series-1)" },
  { key: "reste", label: "Reste à payer", color: "var(--series-4)" },
] as const

/** Masse salariale hebdomadaire : payé vs reste à payer (empilé, une seule échelle). */
export function PayrollWeeksChart({ paiements }: { paiements: Paiement[] }) {
  const data = useMemo(() => {
    const map = new Map<string, { semaine: string; paye: number; reste: number; n: number }>()
    paiements.forEach((p) => {
      const m = map.get(p.semaine) ?? { semaine: p.semaine, paye: 0, reste: 0, n: 0 }
      if (p.statut === "paye") m.paye += p.net
      else m.reste += p.net
      m.n++
      map.set(p.semaine, m)
    })
    return [...map.values()].sort((a, b) => Number(a.semaine.slice(1)) - Number(b.semaine.slice(1))).slice(-10)
  }, [paiements])

  return (
    <div>
      <div className="mb-3">
        <Legend items={PAY_SERIES.map((s) => ({ label: s.label, color: s.color, kind: "box" }))} />
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -6 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--grid-line)" />
            <XAxis dataKey="semaine" tickLine={false} axisLine={false} tick={axis} />
            <YAxis tickLine={false} axisLine={false} tick={axis} width={54} tickFormatter={(v) => fmtAxe(v)} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
                    <div className="mb-1 font-semibold">Semaine {String(label).slice(1)} · {payload[0].payload.n} paiements</div>
                    {PAY_SERIES.map((s) => (
                      <div key={s.key} className="flex items-center gap-2">
                        <span className="size-2 rounded-sm" style={{ background: s.color }} />
                        <span className="text-muted-foreground">{s.label}</span>
                        <span className="ml-auto pl-3 font-mono font-semibold">{fmtMontant(payload[0].payload[s.key])}</span>
                      </div>
                    ))}
                  </div>
                ) : null
              }
            />
            <Bar dataKey="paye" stackId="a" fill="var(--series-1)" stroke="var(--card)" strokeWidth={2} isAnimationActive={false} />
            <Bar dataKey="reste" stackId="a" fill="var(--series-4)" stroke="var(--card)" strokeWidth={2} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

/**
 * Répartition des montants payés par mode de règlement (mobile money, virement bancaire, espèces),
 * avec le détail par opérateur sous le mobile money.
 */
export function CanalBars({ paiements }: { paiements: Paiement[] }) {
  const paid = paiements.filter((p) => p.statut === "paye")
  const rows = CANAL_ORDER.map((c) => {
    const ps = paid.filter((p) => p.canal === c)
    return { id: c, ...CANAUX[c], ps, total: ps.reduce((a, p) => a + p.net, 0) }
  })
  const max = Math.max(1, ...rows.map((r) => r.total))
  const sum = rows.reduce((a, r) => a + r.total, 0) || 1
  const unit = { mobile_money: "transactions", banque: "virements", especes: "remises en caisse" } as const
  return (
    <div className="space-y-4">
      {rows.map((r, i) => (
        <div key={r.id}>
          <div className="mb-1 flex items-baseline justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-sm" style={{ background: r.color }} />
              {r.label}
            </span>
            <span className="font-mono">
              <b>{fmtMontant(r.total)}</b> <span className="text-muted-foreground">· {Math.round((r.total / sum) * 100)} %</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <motion.div className="h-full rounded-full" style={{ background: r.color }} initial={{ width: 0 }} animate={{ width: `${(r.total / max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.06 }} />
          </div>
          <div className="mt-0.5 text-[10px] text-muted-foreground">{num(r.ps.length)} {unit[r.id]} confirmé(e)s</div>
          {r.id === "mobile_money" && r.total > 0 && (
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 border-l-2 pl-2 text-[10px] text-muted-foreground">
              {OPERATEURS.map((o) => {
                const t = r.ps.filter((p) => p.operateur === o.id).reduce((a, p) => a + p.net, 0)
                return (
                  <span key={o.id} className="flex justify-between gap-2">
                    <span>{o.id}</span>
                    <span className="font-mono text-foreground">{fmtMontant(t)}</span>
                  </span>
                )
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * Carte schématique des zones : chaque tuile est une zone, colorée par statut d’avancement.
 * L’intensité reflète le taux de couverture des ménages.
 */
export function ZoneMap({
  zones,
  onSelect,
  selected,
  highlight,
  highlightLabel = "zone affectée",
}: {
  zones: Zone[]
  onSelect?: (z: Zone) => void
  selected?: string
  /** Zones mises en avant (ex. celles d’un agent) ; les autres restent visibles en estompé pour le contexte. */
  highlight?: Set<string>
  /** Mention ajoutée à l’infobulle des zones mises en avant. */
  highlightLabel?: string
}) {
  const cols = Math.max(...zones.map((z) => z.gx), 0) + 1
  return (
    <div className="relative overflow-hidden rounded-xl border bg-muted/30 p-3">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-50" />
      <div className="relative grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {zones.map((z, i) => {
          const cov = z.objectifMenages ? z.menagesRecenses / z.objectifMenages : 0
          const color = ZONE_STATUT[z.statut].color
          const dimmed = highlight ? !highlight.has(z.id) : false
          return (
            <UiTooltip key={z.id}>
              <TooltipTrigger asChild>
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.02 }}
                  onClick={() => onSelect?.(z)}
                  style={{ gridColumnStart: z.gx + 1, gridRowStart: z.gy + 1 }}
                  className={cn(
                    "group relative flex aspect-[4/3] min-h-14 flex-col justify-between overflow-hidden rounded-lg border bg-card p-1.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
                    selected === z.id && "ring-2 ring-brand-azure",
                    highlight && !dimmed && "border-brand-azure/60 shadow-sm",
                    dimmed && "opacity-35 saturate-0 hover:opacity-70"
                  )}
                >
                  <span className="absolute inset-x-0 bottom-0 transition-all" style={{ height: `${Math.max(z.statut === "preparation" ? 0 : 8, cov * 100)}%`, background: color, opacity: 0.22 }} />
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
                  <span className="relative truncate text-[10px] leading-tight font-semibold sm:text-[11px]">{z.nom}</span>
                  <span className="relative font-mono text-[10px] text-muted-foreground">{Math.round(cov * 100)} %</span>
                </motion.button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-semibold">{z.nom}{highlight && !dimmed ? ` · ${highlightLabel}` : ""}</p>
                <p className="opacity-80">
                  {ZONE_STATUT[z.statut].label} · {num(z.menagesRecenses)} / {num(z.objectifMenages)} ménages
                </p>
              </TooltipContent>
            </UiTooltip>
          )
        })}
      </div>
    </div>
  )
}

export function Donut({ value, size = 132, color = "var(--series-1)", children }: { value: number; size?: number; color?: string; children?: React.ReactNode }) {
  const r = size / 2 - 9
  const c = 2 * Math.PI * r
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={12} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, value)) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

