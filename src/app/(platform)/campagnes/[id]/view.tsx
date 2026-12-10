"use client"

import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, CalendarRange, CircleDollarSign, Home, Map as MapIcon, MapPin, UserRound, Users, Wallet } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { budgetZones, campagneMetrics, sumBy } from "@/lib/metrics"
import { CANAUX, FONCTIONS, SUPERVISEURS, ZONE_ORDER, ZONE_STATUT } from "@/lib/referentiels"
import { daysBetween, fmtDate, fromNow, num, pct, fmtMontant } from "@/lib/format"
import type { Zone, ZoneStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { AgentBadge, CampagneBadge, Empty, ExportMenu, Kpi, LotBadge, Meter, Panel, ZoneBadge, ZoneStack } from "@/components/platform/bits"
import { ActivityChart, PayrollWeeksChart, ZoneMap } from "@/components/platform/charts"
import { GeoZoneMap } from "@/components/platform/geo-map"

export default function View() {
  const { id } = useParams<{ id: string }>()
  const zoneParam = useSearchParams().get("zone")
  const { user, campagnes, zones, agents, paiements, activites, lots, groupes, affectations, categories } = useScope()
  const setZoneStatut = useOnip((s) => s.setZoneStatut)
  const showMap = useOnip((s) => s.showMap)
  const toggleMap = useOnip((s) => s.toggleMap)
  const [zoneId, setZoneId] = useState<string | null>(zoneParam)
  const c = campagnes.find((x) => x.id === id)

  if (!c) return <Empty icon={MapIcon} title="Campagne introuvable" text="Elle n’existe pas ou ne fait pas partie de votre périmètre." />

  const m = campagneMetrics(c, zones, agents, paiements, affectations)
  const b = budgetZones(m.zones, affectations, paiements, categories)
  const cz = m.zones
  const cg = groupes.filter((g) => g.campagneId === c.id)
  const cl = lots.filter((l) => l.campagneId === c.id).sort((a, b) => b.creeLe.localeCompare(a.creeLe))
  const cp = paiements.filter((p) => p.campagneId === c.id)
  const zone = cz.find((z) => z.id === zoneId)
  const editable = can(user, "modifierZone")
  const total = Math.max(1, daysBetween(c.debut, c.fin))
  const jour = Math.max(0, Math.min(total, daysBetween(c.debut, new Date())))

  const move = (z: Zone, s: ZoneStatut) => {
    setZoneStatut(z.id, s)
    toast.success(`${z.nom} : ${ZONE_STATUT[s].label}`)
  }

  return (
    <>
      <Link href="/campagnes" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Campagnes
      </Link>

      <div className="relative mb-6 overflow-hidden rounded-3xl border bg-card p-6">
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: c.couleur }} />
        <div className="absolute -top-20 -right-20 size-64 rounded-full opacity-15 blur-3xl" style={{ background: c.couleur }} />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-muted-foreground">{c.code}</span>
              <CampagneBadge s={c.statut} />
            </div>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">{c.nom}</h1>
            <p className="text-sm text-muted-foreground">
              {c.entite}{c.commune ? ` (référentiel de Kinshasa)` : ""} · Province de {c.province} · Superviseur : <b className="text-foreground">{SUPERVISEURS[c.superviseurId]}</b>
            </p>
          </div>
          <div className="w-full max-w-sm">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <CalendarRange className="size-3.5" /> {fmtDate(c.debut)} → {fmtDate(c.fin)}
              </span>
              <span className="font-mono font-semibold">
                {c.statut === "planifiee" ? `J-${Math.max(0, -daysBetween(c.debut, new Date()))}` : `J${jour}/${total}`}
              </span>
            </div>
            <Meter value={jour / total} color={c.couleur} className="h-2" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={MapIcon} label="Zones terminées" value={m.counts.terminee} hint={`${m.counts.en_cours} en cours · ${m.counts.preparation} en préparation`} accent="bg-brand-navy" />
        <Kpi icon={Home} label="Ménages recensés" value={m.menages} format={num} hint={`${pct(m.couverture)} de ${num(m.objectif)} · ${num(m.adresses)} adresses`} accent="bg-brand-azure" />
        <Kpi icon={Users} label="Agents actifs" value={m.actifs} hint={`${m.agents.length} personnes mobilisées · ${cg.length} équipes`} accent="bg-cyan-600" />
        <Kpi icon={CircleDollarSign} label="Solde budgétaire" value={b.solde} format={fmtMontant} hint={`Budget ${fmtMontant(b.budget)} · payé ${fmtMontant(b.paye)} · prévu ${fmtMontant(b.prevision)}`} accent="bg-emerald-600" href="/budget" />
      </div>

      <Tabs defaultValue={zoneParam ? "zones" : "apercu"} className="mt-6">
        <TabsList className="mb-4 h-10 rounded-xl">
          <TabsTrigger value="apercu" className="rounded-lg px-4">Vue d’ensemble</TabsTrigger>
          <TabsTrigger value="zones" className="rounded-lg px-4">Zones ({cz.length})</TabsTrigger>
          <TabsTrigger value="agents" className="rounded-lg px-4">Personnes ({m.agents.length})</TabsTrigger>
          <TabsTrigger value="paie" className="rounded-lg px-4">Paie</TabsTrigger>
        </TabsList>

        <TabsContent value="apercu" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Panel
              title="Carte des zones"
              subtitle={showMap ? "Carte réelle (OpenStreetMap) : cliquez une zone pour le détail." : "Chaque tuile est une zone ; remplissage = couverture des ménages. Cliquez pour le détail."}
              className="xl:col-span-3"
              actions={
                <div className="no-print flex rounded-lg border bg-muted/40 p-0.5 text-xs" role="group" aria-label="Type de carte">
                  {[[true, "Carte réelle"], [false, "Schéma"]].map(([v, l]) => (
                    <button key={String(v)} type="button" aria-pressed={showMap === v} onClick={() => showMap !== v && toggleMap()} className={cn("rounded-md px-2.5 py-1 font-medium", showMap === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                      {l as string}
                    </button>
                  ))}
                </div>
              }
            >
              {!cz.length ? (
                <Empty icon={MapIcon} title="Aucune zone" />
              ) : showMap ? (
                <GeoZoneMap zones={cz} onSelect={(z) => z && setZoneId(z.id)} selected={zoneId ?? undefined} className="h-[420px]" />
              ) : (
                <ZoneMap zones={cz} onSelect={(z) => setZoneId(z.id)} selected={zoneId ?? undefined} />
              )}
              <div className="mt-3">
                <ZoneStack zones={cz} showLegend />
              </div>
            </Panel>
            <Panel title="Activité" subtitle="Ménages recensés par jour" className="xl:col-span-2">
              <ActivityChart activites={activites.filter((a) => a.campagneId === c.id)} days={c.statut === "cloturee" ? 45 : 30} />
            </Panel>
          </div>
          <Panel title="Équipes" subtitle="Groupes d’agents et zones affectées">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {cg.map((g) => {
                const gz = cz.filter((z) => z.groupeId === g.id)
                const ga = m.agents.filter((a) => a.groupeId === g.id)
                const chef = ga.find((a) => a.id === g.chefId)
                return (
                  <div key={g.id} className="rounded-xl border p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{g.nom}</span>
                      <span className="text-xs text-muted-foreground">{ga.length} agents</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">Superviseur : {SUPERVISEURS[g.superviseurId] ?? "—"}</div>
                    <div className="text-[11px] text-muted-foreground">Chef : {chef ? agentName(chef) : "—"}</div>
                    <ZoneStack zones={gz} height={6} />
                    <div className="mt-2 flex flex-wrap gap-1">
                      {gz.map((z) => (
                        <span key={z.id} className="rounded border px-1.5 py-0.5 text-[10px]">{z.nom}</span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="zones">
          <div className="mb-3 flex justify-end">
            <ExportMenu
              size="sm"
              name={`zones-${c.code}`}
              title={`Zones — ${c.code} ${c.nom}`}
              rows={cz}
              columns={[
                { key: "zone", label: "Zone", value: (z) => z.nom },
                { key: "statut", label: "Statut", value: (z) => ZONE_STATUT[z.statut].label },
                { key: "equipe", label: "Équipe", value: (z) => cg.find((g) => g.id === z.groupeId)?.nom },
                { key: "objectif", label: "Objectif ménages", value: (z) => z.objectifMenages },
                { key: "menages", label: "Ménages recensés", value: (z) => z.menagesRecenses },
                { key: "adresses", label: "Adresses attribuées", value: (z) => z.adressesAttribuees },
                { key: "couverture", label: "Couverture (%)", value: (z) => Math.round((z.menagesRecenses / z.objectifMenages) * 1000) / 10 },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {ZONE_ORDER.map((s) => {
              const col = cz.filter((z) => z.statut === s)
              return (
                <div key={s} className="rounded-2xl border bg-muted/30 p-3">
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <span className="size-2.5 rounded-sm" style={{ background: ZONE_STATUT[s].color }} />
                      {ZONE_STATUT[s].label}
                    </span>
                    <span className="rounded-full bg-card px-2 py-0.5 font-mono text-xs">{col.length}</span>
                  </div>
                  <div className="space-y-2">
                    {col.map((z) => {
                      const cov = z.menagesRecenses / z.objectifMenages
                      const i = ZONE_ORDER.indexOf(s)
                      return (
                        <div key={z.id} className="rounded-xl border bg-card p-3 shadow-xs">
                          <button className="w-full text-left" onClick={() => setZoneId(z.id)}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-sm font-semibold">
                                <MapPin className="size-3.5 text-muted-foreground" /> {z.nom}
                              </span>
                              <span className="font-mono text-xs">{pct(cov)}</span>
                            </div>
                            <Meter value={cov} color={ZONE_STATUT[s].color} className="mt-2" />
                            <div className="mt-1.5 text-[11px] text-muted-foreground">
                              {num(z.menagesRecenses)}/{num(z.objectifMenages)} ménages · {cg.find((g) => g.id === z.groupeId)?.nom} · maj {fromNow(z.majLe)}
                            </div>
                          </button>
                          {editable && (
                            <div className="mt-2 flex gap-1.5 border-t pt-2">
                              {i > 0 && (
                                <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={() => move(z, ZONE_ORDER[i - 1])}>
                                  ← {ZONE_STATUT[ZONE_ORDER[i - 1]].short}
                                </Button>
                              )}
                              {i < 2 && (
                                <Button size="xs" variant="secondary" className="ml-auto" onClick={() => move(z, ZONE_ORDER[i + 1])}>
                                  {ZONE_STATUT[ZONE_ORDER[i + 1]].short} →
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {col.length === 0 && <p className="px-1 py-6 text-center text-xs text-muted-foreground">Aucune zone</p>}
                  </div>
                </div>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="agents">
          <Panel
            title="Personnes impliquées"
            subtitle="Agents et encadrement mobilisés sur la campagne"
            actions={
              <ExportMenu
                size="sm"
                name={`agents-${c.code}`}
                title={`Agents — ${c.code} ${c.nom}`}
                rows={m.agents}
                columns={[
                  { key: "matricule", label: "Matricule", value: (a) => a.matricule },
                  { key: "nom", label: "Nom complet", value: (a) => agentName(a) },
                  { key: "fonction", label: "Fonction", value: (a) => FONCTIONS[a.fonction].label },
                  { key: "equipe", label: "Équipe", value: (a) => cg.find((g) => g.id === a.groupeId)?.nom },
                  { key: "telephone", label: "Téléphone", value: (a) => a.telephone },
                  { key: "operateur", label: "Opérateur", value: (a) => a.operateur },
                  { key: "mode", label: "Mode de règlement", value: (a) => CANAUX[a.canal].label },
                  { key: "fiches", label: "Fiches validées", value: (a) => a.fiches },
                  { key: "jours", label: "Jours prestés", value: (a) => a.joursPrestes },
                ]}
              />
            }
          >
            <div className="-mx-4 sm:-mx-5 overflow-x-auto">
              <table className="mh-2 mh-3 mh-4 mh-5 mh-7 w-full text-sm md:min-w-[760px]">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 pb-2 font-medium">Agent</th>
                    <th className="pb-2 font-medium">Fonction</th>
                    <th className="pb-2 font-medium">Équipe</th>
                    <th className="pb-2 text-right font-medium">Fiches</th>
                    <th className="pb-2 text-right font-medium">Jours</th>
                    <th className="pb-2 font-medium">Statut</th>
                    <th className="px-5 pb-2 text-right font-medium">Dernière sync</th>
                  </tr>
                </thead>
                <tbody>
                  {m.agents.map((a) => (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-2.5">
                        <Link href={`/agents/${a.id}`} className="flex items-center gap-2.5 hover:text-brand-azure">
                          <UserRound className="size-4 text-muted-foreground" />
                          <span>
                            <span className="block font-medium">{agentName(a)}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">{a.matricule}</span>
                            <span className="block text-[11px] text-muted-foreground md:hidden">{FONCTIONS[a.fonction].label} · {num(a.fiches)} fiches · sync {fromNow(a.derniereSync)}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="text-xs">{FONCTIONS[a.fonction].label}</td>
                      <td className="text-xs">{cg.find((g) => g.id === a.groupeId)?.nom}</td>
                      <td className="text-right font-mono text-xs">{num(a.fiches)}</td>
                      <td className="text-right font-mono text-xs">{a.joursPrestes}</td>
                      <td className="max-md:pr-4"><AgentBadge s={a.statut} /></td>
                      <td className="px-5 text-right text-xs text-muted-foreground">{fromNow(a.derniereSync)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="paie" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Panel title="Paie hebdomadaire" subtitle="Payé et reste à payer par semaine" className="xl:col-span-3">
              {cp.length ? <PayrollWeeksChart paiements={cp} /> : <Empty icon={Wallet} title="Aucun paiement" text="La paie démarre après la première semaine de terrain." />}
            </Panel>
            <Panel title="Lots de paie" subtitle="Circuit : attestation superviseur → validation DGA Finances → approbation DG → paiement hors plateforme → confirmation" className="xl:col-span-2">
              <div className="space-y-2">
                {cl.length === 0 && <p className="text-sm text-muted-foreground">Aucun lot pour l’instant.</p>}
                {cl.map((l) => {
                  const ps = cp.filter((p) => p.lotId === l.id)
                  return (
                    <Link key={l.id} href={`/paie?lot=${l.id}`} className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/40">
                      <span className="grid size-9 place-items-center rounded-lg bg-secondary font-mono text-[11px] font-bold">{l.semaine}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{l.periode}</div>
                        <div className="text-[11px] text-muted-foreground">{ps.length} agents</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold">{fmtMontant(sumBy(ps, (p) => p.net))}</div>
                        <LotBadge s={l.statut} />
                      </div>
                    </Link>
                  )
                })}
              </div>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <Sheet open={!!zone} onOpenChange={(o) => !o && setZoneId(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {zone && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <MapPin className="size-4 text-brand-azure" /> {zone.nom}
                </SheetTitle>
                <SheetDescription>
                  {zone.type} · {c.entite} · {cg.find((g) => g.id === zone.groupeId)?.nom}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4">
                <ZoneBadge s={zone.statut} />
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Objectif", zone.objectifMenages],
                    ["Ménages", zone.menagesRecenses],
                    ["Adresses", zone.adressesAttribuees],
                  ].map(([l, v]) => (
                    <div key={l} className="rounded-xl border p-3">
                      <div className="font-heading text-lg font-bold">{num(v as number)}</div>
                      <div className="text-[11px] text-muted-foreground">{l}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>Couverture des ménages</span>
                    <span className="font-mono font-semibold">{pct(zone.menagesRecenses / zone.objectifMenages)}</span>
                  </div>
                  <Meter value={zone.menagesRecenses / zone.objectifMenages} color={ZONE_STATUT[zone.statut].color} className="h-2" />
                </div>
                <div>
                  <div className="mb-2 text-xs font-semibold">État d’avancement</div>
                  <div className="grid grid-cols-3 gap-2">
                    {ZONE_ORDER.map((s) => (
                      <button
                        key={s}
                        disabled={!editable}
                        onClick={() => move(zone, s)}
                        className={cn(
                          "rounded-xl border p-2.5 text-left text-xs transition-all disabled:cursor-not-allowed",
                          zone.statut === s ? "border-transparent ring-2 ring-brand-azure" : editable && "hover:bg-muted"
                        )}
                      >
                        <span className="mb-1.5 block h-1 w-5 rounded-full" style={{ background: ZONE_STATUT[s].color }} />
                        {ZONE_STATUT[s].label}
                      </button>
                    ))}
                  </div>
                  {!editable && <p className="mt-2 text-[11px] text-muted-foreground">Seuls le DGA Technique, le superviseur et le chef d’équipe peuvent modifier l’état d’une zone.</p>}
                </div>
                <div>
                  <div className="mb-2 text-xs font-semibold">Agents de l’équipe</div>
                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    {m.agents
                      .filter((a) => a.groupeId === zone.groupeId)
                      .map((a) => (
                        <Link key={a.id} href={`/agents/${a.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-muted">
                          <span>{agentName(a)}</span>
                          <span className="text-muted-foreground">{FONCTIONS[a.fonction].short}</span>
                        </Link>
                      ))}
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">Dernière mise à jour {fromNow(zone.majLe)}</p>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
