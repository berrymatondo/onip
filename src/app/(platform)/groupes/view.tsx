"use client"

import Link from "next/link"
import { useState } from "react"
import { Crown, Flag, MapPin, Users } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { payTotals, sumBy } from "@/lib/metrics"
import { FONCTIONS, SUPERVISEURS } from "@/lib/referentiels"
import { num, fmtMontant } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CampagneBadge, ExportMenu, Meter, PageHeader, ZoneStack } from "@/components/platform/bits"

export default function View() {
  const { user, campagnes, groupes, agents, zones, paiements } = useScope()
  const setGroupeSuperviseur = useOnip((s) => s.setGroupeSuperviseur)
  const peutAffecter = can(user, "affecterSuperviseur")
  const [camp, setCamp] = useState("all")
  const [sup, setSup] = useState("all")
  const shown = campagnes.filter((c) => camp === "all" || c.id === camp)
  const superviseurs = [...new Set(groupes.map((g) => g.superviseurId))]

  const rows = groupes
    .filter((g) => shown.some((c) => c.id === g.campagneId))
    .filter((g) => sup === "all" || g.superviseurId === sup)
    .map((g) => {
      const ga = agents.filter((a) => a.groupeId === g.id)
      const ids = new Set(ga.map((a) => a.id))
      return {
        g,
        c: campagnes.find((c) => c.id === g.campagneId)!,
        ga,
        gz: zones.filter((z) => z.groupeId === g.id),
        chef: ga.find((a) => a.id === g.chefId),
        fiches: sumBy(ga, (a) => a.fiches),
        pay: payTotals(paiements.filter((p) => ids.has(p.agentId))),
      }
    })
  const maxF = Math.max(1, ...rows.map((r) => r.fiches))

  return (
    <>
      <PageHeader
        eyebrow="Ressources humaines"
        title="Groupes & équipes"
        description="Chaque agent de terrain appartient à un groupe piloté par un superviseur : encadrement, zones, productivité et situation de paie de chaque groupe."
        actions={
          <ExportMenu
            name="groupes"
            title="Groupes d’agents"
            rows={rows}
            columns={[
              { key: "campagne", label: "Campagne", value: (r) => r.c.code },
              { key: "groupe", label: "Groupe", value: (r) => r.g.nom },
              { key: "superviseur", label: "Superviseur", value: (r) => SUPERVISEURS[r.g.superviseurId] ?? "" },
              { key: "chef", label: "Chef d’équipe", value: (r) => (r.chef ? agentName(r.chef) : "") },
              { key: "agents", label: "Agents", value: (r) => r.ga.length },
              { key: "zones", label: "Zones", value: (r) => r.gz.map((z) => z.nom).join(", ") },
              { key: "fiches", label: "Fiches validées", value: (r) => r.fiches },
              { key: "paye", label: "Payé (USD)", value: (r) => Math.round(r.pay.paye) },
              { key: "reste", label: "Reste à payer (USD)", value: (r) => Math.round(r.pay.reste) },
            ]}
          />
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[{ id: "all", nom: "Toutes", couleur: "var(--brand-navy)" }, ...campagnes].map((c) => (
          <button
            key={c.id}
            onClick={() => setCamp(c.id)}
            className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium", camp === c.id ? "border-transparent bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep" : "bg-card hover:bg-muted")}
          >
            <span className="size-2 rounded-full" style={{ background: c.couleur }} />
            {c.nom}
          </button>
        ))}
      </div>
      {superviseurs.length > 1 && (
        <Select value={sup} onValueChange={setSup}>
          <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les superviseurs</SelectItem>
            {superviseurs.map((id) => <SelectItem key={id} value={id}>{SUPERVISEURS[id] ?? id}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      </div>

      <div className="space-y-8">
        {shown.map((c) => {
          const cr = rows.filter((r) => r.c.id === c.id)
          if (!cr.length) return null
          return (
            <section key={c.id}>
              <div className="mb-3 flex items-center gap-3">
                <span className="h-6 w-1 rounded-full" style={{ background: c.couleur }} />
                <Link href={`/campagnes/${c.id}`} className="font-heading text-lg font-semibold hover:text-brand-azure">
                  {c.code} · {c.nom}
                </Link>
                <CampagneBadge s={c.statut} />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                {cr.map((r) => (
                  <div key={r.g.id} className="card-elevated p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading text-base font-semibold">{r.g.nom}</h3>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="size-3.5" /> {r.ga.length}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Flag className="size-3.5 shrink-0 text-brand-azure" />
                      {peutAffecter ? (
                        <Select
                          value={r.g.superviseurId}
                          onValueChange={(v) => {
                            setGroupeSuperviseur(r.g.id, v)
                            toast.success(`${r.g.nom} confiée à ${SUPERVISEURS[v]}`)
                          }}
                        >
                          <SelectTrigger size="sm" className="h-7 min-w-0 flex-1 text-xs" aria-label={`Superviseur de ${r.g.nom}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(SUPERVISEURS).map(([id, nom]) => <SelectItem key={id} value={id}>{nom}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span>Superviseur : <span className="text-foreground">{SUPERVISEURS[r.g.superviseurId] ?? "—"}</span></span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Crown className="size-3.5 text-brand-gold" />
                      {r.chef ? <Link href={`/agents/${r.chef.id}`} className="hover:text-foreground">{agentName(r.chef)}</Link> : "Chef à désigner"}
                    </div>
                    <div className="mt-4">
                      <ZoneStack zones={r.gz} height={6} />
                      <div className="mt-2 flex flex-wrap gap-1">
                        {r.gz.map((z) => (
                          <span key={z.id} className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px]">
                            <MapPin className="size-2.5" /> {z.nom}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 border-t pt-3 text-xs">
                      <div className="mb-1 flex justify-between">
                        <span className="text-muted-foreground">Fiches validées</span>
                        <span className="font-mono font-semibold">{num(r.fiches)}</span>
                      </div>
                      <Meter value={r.fiches / maxF} />
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <div className="text-muted-foreground">Payé</div>
                          <div className="font-mono font-semibold">{fmtMontant(r.pay.paye)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Reste</div>
                          <div className={cn("font-mono font-semibold", r.pay.reste > 0 && "text-amber-700 dark:text-amber-300")}>{fmtMontant(r.pay.reste)}</div>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1">
                        {Object.entries(FONCTIONS).map(([k, f]) => {
                          const n = r.ga.filter((a) => a.fonction === k).length
                          return n ? (
                            <span key={k} className="rounded-full bg-muted px-2 py-0.5 text-[10px]">
                              {n} {f.short.toLowerCase()}
                            </span>
                          ) : null
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}
