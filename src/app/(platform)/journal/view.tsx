"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { History, Search } from "lucide-react"
import { useOnip } from "@/lib/store"
import { ROLES, USERS, SUPERVISEURS } from "@/lib/referentiels"
import { fmtDate, fromNow, num } from "@/lib/format"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Empty, ExportMenu, PageHeader, Panel } from "@/components/platform/bits"

const ROLE_TONE: Record<Role, string> = {
  dg: "bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep",
  dga: "bg-brand-azure text-white",
  dgaf: "bg-emerald-700 text-white",
  superviseur: "bg-secondary text-secondary-foreground",
  chef_equipe: "bg-amber-600 text-white",
  agent: "bg-brand-gold text-brand-deep",
}

export default function View() {
  const evenements = useOnip((s) => s.evenements)
  const [q, setQ] = useState("")
  const [role, setRole] = useState<Role | "all">("all")
  const actor = (id: string) => USERS.find((u) => u.id === id)?.nom ?? SUPERVISEURS[id] ?? id
  const list = useMemo(
    () => evenements.filter((e) => (role === "all" || e.role === role) && (!q || `${e.action} ${actor(e.acteurId)}`.toLowerCase().includes(q.toLowerCase()))),
     
    [evenements, q, role]
  )
  const days = useMemo(() => {
    const m = new Map<string, typeof list>()
    list.forEach((e) => {
      const k = e.at.slice(0, 10)
      m.set(k, [...(m.get(k) ?? []), e])
    })
    return [...m.entries()]
  }, [list])

  return (
    <>
      <PageHeader
        eyebrow="Données"
        title="Journal d’activité"
        description="Traçabilité de toutes les opérations : changements de statut des zones, circuit des lots de paie, gestion des agents et des barèmes."
        actions={
          <ExportMenu
            name="journal"
            title="Journal d’activité"
            rows={list}
            columns={[
              { key: "date", label: "Date", value: (e) => fmtDate(e.at, "dd/MM/yyyy HH:mm") },
              { key: "acteur", label: "Acteur", value: (e) => actor(e.acteurId) },
              { key: "role", label: "Rôle", value: (e) => ROLES[e.role].label },
              { key: "action", label: "Action", value: (e) => e.action },
              { key: "objet", label: "Objet", value: (e) => e.cible },
            ]}
          />
        }
      />
      <Panel>
        <div className="mb-5 flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une action, un lot, une zone…" className="h-9 rounded-xl pl-9" />
          </div>
          <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl border bg-muted/40 p-1 scrollbar-none">
            {(["all", "dg", "dga", "dgaf", "superviseur", "chef_equipe", "agent"] as const).map((r) => (
              <button key={r} onClick={() => setRole(r)} className={cn("shrink-0 rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap", role === r ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {r === "all" ? "Tous" : ROLES[r].short}
              </button>
            ))}
          </div>
        </div>
        <div className="mb-3 text-xs text-muted-foreground">{num(list.length)} événement(s)</div>
        {list.length === 0 ? (
          <Empty icon={History} title="Aucun événement" />
        ) : (
          <div className="space-y-6">
            {days.slice(0, 30).map(([d, evs]) => (
              <div key={d}>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{fmtDate(d, "EEEE d MMMM yyyy")}</div>
                <ol className="relative space-y-1 border-l pl-5">
                  {evs.map((e) => (
                    <li key={e.id} className="relative">
                      <span className="absolute top-3 -left-[25px] size-2.5 rounded-full border-2 border-card bg-brand-azure" />
                      <Link href={e.lien ?? "#"} className="flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 hover:bg-muted/60">
                        <span className="w-12 font-mono text-xs text-muted-foreground">{fmtDate(e.at, "HH:mm")}</span>
                        <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-bold", ROLE_TONE[e.role])}>{ROLES[e.role].short}</span>
                        <span className="min-w-0 flex-1 text-sm">{e.action}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {actor(e.acteurId)} · {fromNow(e.at)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  )
}
