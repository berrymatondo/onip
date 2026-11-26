"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { CheckCircle2, MapPin, Smartphone } from "lucide-react"

const ZONES: [string, number][] = [
  ["Batetela", 2], ["Croix-Rouge", 2], ["Golf", 2], ["Haut-Commandement", 2], ["Lemera", 2], ["Révolution", 2],
  ["Clinique", 1], ["Commerce", 1], ["Fleuve", 0], ["Gare", 0], ["Funa", 1], ["Mososo", 0],
]
const COLORS = ["var(--series-4)", "var(--series-1)", "var(--series-3)"]
const LABELS = ["En préparation", "En cours", "Terminée"]
const PAYS = [
  ["M. Kabongo", "M-Pesa", "106,80"],
  ["G. Mukendi", "Orange Money", "100,00"],
  ["J. Ilunga", "Airtel Money", "151,00"],
  ["D. Nsimba", "M-Pesa", "92,40"],
  ["P. Mwamba", "Afrimoney", "100,00"],
]

/** Aperçu animé du tableau de bord (démonstration, données fictives). */
export function LivePreview() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 2200)
    return () => clearInterval(t)
  }, [])
  const zones = ZONES.map(([n, s], i) => [n, Math.min(2, s + (i === 8 + (tick % 4) ? 1 : 0))] as const)
  const counts = [0, 1, 2].map((s) => zones.filter((z) => z[1] === s).length)
  const pay = PAYS[tick % PAYS.length]

  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-brand-azure/20 blur-3xl" />
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] text-white/50">ADR-KIN-01 · EN COURS</div>
            <div className="font-heading text-lg font-semibold">Campagne Gombe</div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> Temps réel
          </span>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {zones.map(([n, s]) => (
            <div key={n} className="relative h-14 overflow-hidden rounded-lg border border-white/10 bg-white/5 p-1.5">
              <motion.span className="absolute inset-x-0 top-0 h-1" animate={{ background: COLORS[s] }} />
              <motion.span className="absolute inset-x-0 bottom-0" animate={{ height: `${[6, 55, 100][s]}%`, background: COLORS[s] }} style={{ opacity: 0.25 }} transition={{ duration: 0.8 }} />
              <span className="relative block truncate text-[10px] font-medium text-white/85">{n}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-white/60">
          {LABELS.map((l, i) => (
            <span key={l} className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: COLORS[i] }} /> {l} <b className="font-mono text-white">{counts[i]}</b>
            </span>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
          {[
            ["13 284", "ménages"],
            ["27", "agents actifs"],
            ["94 %", "payé"],
          ].map(([v, l]) => (
            <div key={l}>
              <div className="font-heading text-xl font-bold">{v}</div>
              <div className="text-[10px] text-white/50">{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 h-12 overflow-hidden rounded-xl bg-white/5">
          <AnimatePresence mode="wait">
            <motion.div key={tick} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} className="flex h-12 items-center gap-3 px-3 text-xs">
              <Smartphone className="size-4 text-sky-300" />
              <span className="text-white/80">
                {pay[0]} · {pay[1]}
              </span>
              <span className="ml-auto font-mono font-semibold">{pay[2]} $US</span>
              <CheckCircle2 className="size-4 text-emerald-400" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 6, repeat: Infinity }} className="absolute -bottom-6 -left-6 hidden items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-foreground shadow-xl sm:flex">
        <MapPin className="size-4 text-brand-azure" />
        <div className="text-xs">
          <div className="font-semibold">Zone Fleuve → En cours</div>
          <div className="text-muted-foreground">Superviseur · il y a 2 min</div>
        </div>
      </motion.div>
    </div>
  )
}
