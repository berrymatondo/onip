"use client"

import { Fragment, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowUpRight, ChevronDown, ChevronRight, CircleDollarSign, Landmark, Pencil, PiggyBank, Users, Wallet } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { can, useScope } from "@/lib/scope"
import { budgetZones, type LigneBudget } from "@/lib/metrics"
import { CAMPAGNE_STATUT, TAUX_FRAIS_MM } from "@/lib/referentiels"
import { num, pct, fmtMontant } from "@/lib/format"
import type { Campagne, Zone } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Empty, ExportMenu, Kpi, Meter, PageHeader, Panel } from "@/components/platform/bits"

type Row = { niveau: "Commune" | "Quartier"; commune: string; quartier: string; campagne: string; l: LigneBudget }

export default function View() {
  const { user, campagnes, zones, affectations, paiements, categories } = useScope()
  const setBudget = useOnip((s) => s.setBudgetZone)
  const [camp, setCamp] = useState("all")
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [edit, setEdit] = useState<{ id: string; v: string } | null>(null)
  const editable = can(user, "allouerBudget")
  const router = useRouter()
  /** Tableau de bord filtré sur la campagne (et le quartier) concernés. */
  const versDashboard = (campagneId: string, zoneId?: string) => `/tableau-de-bord?campagne=${campagneId}${zoneId ? `&zone=${zoneId}` : ""}`
  /** Campagne représentant une commune : celle filtrée, sinon la campagne en cours, sinon la plus récente. */
  const campagneDe = (qz: Zone[]) => {
    const cs = [...new Set(qz.map((z) => z.campagneId))].map((id) => campagnes.find((c) => c.id === id)).filter((c): c is Campagne => !!c)
    return (cs.find((c) => c.id === camp) ?? cs.find((c) => c.statut === "en_cours") ?? cs.sort((a, b) => b.debut.localeCompare(a.debut))[0])?.id
  }

  const communeOf = (c?: Campagne) => c?.commune ?? c?.entite ?? "—"
  const shown = campagnes.filter((c) => camp === "all" || c.id === camp)
  const ids = new Set(shown.map((c) => c.id))
  const zs = zones.filter((z) => ids.has(z.campagneId))
  const camps = (z: Zone) => campagnes.find((c) => c.id === z.campagneId)

  const communes = useMemo(() => {
    const m = new Map<string, Zone[]>()
    zs.forEach((z) => {
      const k = communeOf(camps(z))
      m.set(k, [...(m.get(k) ?? []), z])
    })
    return [...m.entries()].map(([nom, qz]) => ({ nom, zones: qz, l: budgetZones(qz, affectations, paiements, categories) })).sort((a, b) => b.l.budget - a.l.budget)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zs, affectations, paiements, categories])
  const total = budgetZones(zs, affectations, paiements, categories)
  const depassements = communes.flatMap((c) => c.zones).filter((z) => budgetZones([z], affectations, paiements, categories).prevision > z.budgetUSD)

  const rows: Row[] = communes.flatMap((c) => [
    { niveau: "Commune" as const, commune: c.nom, quartier: "", campagne: "", l: c.l },
    ...c.zones.map((z) => ({ niveau: "Quartier" as const, commune: c.nom, quartier: z.nom, campagne: camps(z)?.code ?? "", l: budgetZones([z], affectations, paiements, categories) })),
  ])

  return (
    <>
      <PageHeader
        eyebrow="Finances"
        title="Suivi budgétaire par commune et par quartier"
        description="Budget alloué, coût prévisionnel des agents, paiements réalisés et solde disponible. Les quartiers sont consolidés par commune ; les frais mobile money sont inclus dans le budget alloué."
        actions={
          <>
            <Select value={camp} onValueChange={setCamp}>
              <SelectTrigger className="h-10 w-60 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les campagnes</SelectItem>
                {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} · {c.nom} ({CAMPAGNE_STATUT[c.statut].label})</SelectItem>)}
              </SelectContent>
            </Select>
            <ExportMenu
              name="suivi-budgetaire"
              title="Suivi budgétaire par commune et quartier"
              subtitle={camp === "all" ? "Toutes campagnes du périmètre" : shown[0]?.code}
              rows={rows}
              columns={[
                { key: "niveau", label: "Niveau", value: (r) => r.niveau },
                { key: "commune", label: "Commune", value: (r) => r.commune },
                { key: "quartier", label: "Quartier", value: (r) => r.quartier },
                { key: "campagne", label: "Campagne", value: (r) => r.campagne },
                { key: "budget", label: "Budget alloué (USD, frais MM inclus)", value: (r) => Math.round(r.l.budget) },
                { key: "prevision", label: "Coût prévisionnel agents (USD)", value: (r) => Math.round(r.l.prevision) },
                { key: "paye", label: "Payé (USD)", value: (r) => Math.round(r.l.paye * 100) / 100 },
                { key: "frais", label: "dont frais mobile money (USD)", value: (r) => Math.round(r.l.frais * 100) / 100 },
                { key: "solde", label: "Solde disponible (USD)", value: (r) => Math.round(r.l.solde * 100) / 100 },
              ]}
            />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={Landmark} label="Budget alloué" value={total.budget} format={fmtMontant} hint={`${communes.length} commune(s) · ${zs.length} quartier(s)`} accent="bg-brand-navy" />
        <Kpi icon={Users} label="Coût prévisionnel des agents" value={total.prevision} format={fmtMontant} hint={`${pct(total.budget ? total.prevision / total.budget : 0)} du budget · ${num(total.agents)} agent(s)`} accent="bg-brand-azure" />
        <Kpi icon={Wallet} label="Montant payé" value={total.paye} format={fmtMontant} hint={`dont ${fmtMontant(total.frais)} de frais mobile money`} accent="bg-emerald-600" />
        <Kpi icon={PiggyBank} label="Solde disponible" value={total.solde} format={fmtMontant} hint={`${pct(total.budget ? total.solde / total.budget : 0)} du budget restant`} accent={total.solde < 0 ? "bg-brand-red" : "bg-amber-500"} />
      </div>

      {depassements.length > 0 && (
        <div className="mt-4 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
          <AlertTriangle className="size-4 shrink-0 text-amber-600" />
          <span>
            <b>{depassements.length} quartier(s)</b> dont le coût prévisionnel dépasse le budget alloué : {depassements.slice(0, 6).map((z) => z.nom).join(", ")}
            {depassements.length > 6 ? "…" : ""}. {editable ? "Ajustez le budget ou les affectations." : "À arbitrer avec la DGA chargée des Finances."}
          </span>
        </div>
      )}

      <Panel className="mt-6" title="Détail par commune et par quartier" subtitle="Cliquez une ligne de commune pour afficher ses quartiers ; cliquez un nom de commune ou un quartier pour ouvrir le tableau de bord filtré">
        {communes.length === 0 ? (
          <Empty icon={CircleDollarSign} title="Aucune donnée" text="Aucun quartier dans ce périmètre." />
        ) : (
          <div className="-mx-4 sm:-mx-5 overflow-x-auto">
            <table className="mh-3 mh-4 mh-6 w-full text-sm md:min-w-[980px]">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Commune · quartier</th>
                  <th className="pb-2 text-right font-medium">Budget<span className="max-md:hidden"> alloué</span></th>
                  <th className="pb-2 text-right font-medium">Coût prévisionnel</th>
                  <th className="pb-2 text-right font-medium">Payé</th>
                  <th className="pr-4 pb-2 text-right font-medium md:pr-0">Solde<span className="max-md:hidden"> disponible</span></th>
                  <th className="w-44 px-5 pb-2 font-medium">Consommation</th>
                </tr>
              </thead>
              <tbody>
                {communes.map((c) => {
                  const isOpen = open.has(c.nom) || communes.length === 1
                  return (
                    <Fragment key={c.nom}>
                      <tr className="cursor-pointer border-b bg-muted/30 font-semibold hover:bg-muted/60" onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(c.nom)) n.delete(c.nom); else n.add(c.nom); return n })}>
                        <td className="px-5 py-2.5">
                          <span className="flex items-center gap-2">
                            {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                            {campagneDe(c.zones) ? (
                              <Link
                                href={versDashboard(campagneDe(c.zones)!)}
                                onClick={(e) => e.stopPropagation()}
                                className="group/lien inline-flex items-center gap-1 underline-offset-4 hover:text-brand-azure hover:underline"
                                title={`Ouvrir le tableau de bord filtré sur ${c.nom}`}
                              >
                                {c.nom}
                                <ArrowUpRight className="size-3.5 text-muted-foreground group-hover/lien:text-brand-azure" />
                              </Link>
                            ) : (
                              c.nom
                            )}
                            <span className="text-[11px] font-normal text-muted-foreground">{c.zones.length} quartier(s)</span>
                          </span>
                        </td>
                        <Cells l={c.l} />
                      </tr>
                      {isOpen &&
                        c.zones.map((z) => {
                          const l = budgetZones([z], affectations, paiements, categories)
                          return (
                            <tr
                              key={z.id}
                              className="cursor-pointer border-b text-xs last:border-0 hover:bg-brand-azure/5"
                              title={`Ouvrir le tableau de bord sur le quartier ${z.nom}`}
                              onClick={() => router.push(versDashboard(z.campagneId, z.id))}
                            >
                              <td className="py-2 pr-2 pl-9 md:pl-12">
                                <Link href={versDashboard(z.campagneId, z.id)} onClick={(e) => e.stopPropagation()} className="font-medium underline-offset-4 hover:text-brand-azure hover:underline">
                                  {z.nom}
                                </Link>
                                {camp === "all" && <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">{camps(z)?.code}</span>}
                                <span className="ml-1.5 text-[10px] text-muted-foreground">· {l.agents} agent(s)</span>
                              </td>
                              {/* La saisie du budget ne doit pas ouvrir le tableau de bord. */}
                              <td className="text-right font-mono" onClick={(e) => e.stopPropagation()}>
                                {edit?.id === z.id ? (
                                  <form
                                    className="flex justify-end gap-1"
                                    onSubmit={(e) => {
                                      e.preventDefault()
                                      const v = Number(edit.v.replace(/\s/g, ""))
                                      if (!Number.isFinite(v) || v < 0) return toast.error("Montant invalide")
                                      setBudget(z.id, Math.round(v))
                                      toast.success(`Budget de ${z.nom} : ${fmtMontant(v)}`)
                                      setEdit(null)
                                    }}
                                  >
                                    <Input autoFocus value={edit.v} onChange={(e) => setEdit({ id: z.id, v: e.target.value })} className="h-7 w-24 text-right text-xs" inputMode="numeric" />
                                    <span className="self-center text-[10px] text-muted-foreground" title="Saisie en dollars, devise de référence">$US</span>
                                    <Button size="sm" className="h-7 px-2 text-xs" type="submit">OK</Button>
                                  </form>
                                ) : (
                                  <span className="inline-flex items-center gap-1">
                                    {fmtMontant(l.budget)}
                                    {editable && (
                                      <button className="text-muted-foreground hover:text-brand-azure" title="Modifier le budget alloué" onClick={() => setEdit({ id: z.id, v: String(z.budgetUSD) })}>
                                        <Pencil className="size-3" />
                                      </button>
                                    )}
                                  </span>
                                )}
                              </td>
                              <Cells l={l} skipBudget />
                            </tr>
                          )
                        })}
                    </Fragment>
                  )
                })}
                <tr className="border-t-2 font-semibold">
                  <td className="px-5 py-3">Total</td>
                  <Cells l={total} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 rounded-xl border border-dashed p-3 text-[11px] text-muted-foreground">
          <b className="text-foreground">Règles de calcul</b> — Coût prévisionnel = somme des barèmes journaliers × durées d’affectation (jusqu’à la clôture ou la suspension). Payé = paiements confirmés + frais mobile money
          ({pct(TAUX_FRAIS_MM, 1)} des montants versés par mobile money). Solde disponible = budget alloué − montant payé. Commune = somme de ses quartiers.
          {editable ? " Vous pouvez ajuster le budget de chaque quartier (crayon)." : ""}
        </p>
      </Panel>
    </>
  )
}

function Cells({ l, skipBudget }: { l: LigneBudget; skipBudget?: boolean }) {
  const conso = l.budget ? l.paye / l.budget : 0
  const over = l.prevision > l.budget
  return (
    <>
      {!skipBudget && <td className="text-right font-mono">{fmtMontant(l.budget)}</td>}
      <td className={cn("text-right font-mono", over && "text-amber-700 dark:text-amber-300")}>
        {over && <AlertTriangle className="mr-1 inline size-3" />}
        {fmtMontant(l.prevision)}
      </td>
      <td className="text-right font-mono">
        {fmtMontant(l.paye)}
        {l.frais > 0 && <span className="block text-[10px] font-normal text-muted-foreground">dont frais {fmtMontant(l.frais, true)}</span>}
      </td>
      <td className={cn("pr-4 text-right font-mono md:pr-0", l.solde < 0 ? "text-brand-red" : "text-emerald-700 dark:text-emerald-400")}>{fmtMontant(l.solde)}</td>
      <td className="px-5">
        <div className="flex items-center gap-2">
          <Meter value={conso} color={conso > 1 ? "var(--brand-red)" : "var(--series-3)"} />
          <span className="w-10 text-right font-mono text-[11px]">{pct(conso)}</span>
        </div>
      </td>
    </>
  )
}
