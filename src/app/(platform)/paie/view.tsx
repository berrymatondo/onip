"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { AlertTriangle, BadgeCheck, CheckCheck, CircleDollarSign, FileSignature, Hourglass, Layers, RotateCw, Search, Send, ShieldCheck, Smartphone, Undo2, Wallet, XCircle } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, lotAttend, useScope } from "@/lib/scope"
import { payTotals, sumBy } from "@/lib/metrics"
import { FONCTIONS, LOT_STATUT, OPERATEURS, PAIEMENT_STATUT } from "@/lib/referentiels"
import { cdf, fmtDate, num, usd } from "@/lib/format"
import type { Lot, PaiementStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, ExportMenu, Kpi, LotBadge, LotStepper, PageHeader, PaiementBadge, Panel } from "@/components/platform/bits"
import { OperatorBars, PayrollWeeksChart } from "@/components/platform/charts"
import type { Column } from "@/lib/export"
import type { Paiement, Agent, Campagne } from "@/lib/types"

function payColumns(agents: Agent[], campagnes: Campagne[]): Column<Paiement>[] {
  const ag = (id: string) => agents.find((a) => a.id === id)
  return [
    { key: "id", label: "Référence paiement", value: (p) => p.id },
    { key: "lot", label: "Lot", value: (p) => p.lotId },
    { key: "campagne", label: "Campagne", value: (p) => campagnes.find((c) => c.id === p.campagneId)?.code },
    { key: "semaine", label: "Semaine", value: (p) => p.semaine },
    { key: "matricule", label: "Matricule", value: (p) => ag(p.agentId)?.matricule },
    { key: "agent", label: "Agent", value: (p) => agentName(ag(p.agentId)) },
    { key: "fonction", label: "Fonction", value: (p) => { const a = ag(p.agentId); return a ? FONCTIONS[a.fonction].label : "" } },
    { key: "telephone", label: "Téléphone", value: (p) => ag(p.agentId)?.telephone },
    { key: "operateur", label: "Opérateur", value: (p) => p.operateur },
    { key: "jours", label: "Jours", value: (p) => p.jours },
    { key: "fiches", label: "Fiches", value: (p) => p.fiches },
    { key: "base_usd", label: "Base (USD)", value: (p) => p.base },
    { key: "prime_usd", label: "Prime (USD)", value: (p) => p.prime },
    { key: "forfait_usd", label: "Forfait (USD)", value: (p) => p.forfait },
    { key: "retenue_usd", label: "Retenue (USD)", value: (p) => p.retenue },
    { key: "net_usd", label: "Net (USD)", value: (p) => p.net },
    { key: "statut", label: "Statut", value: (p) => PAIEMENT_STATUT[p.statut].label },
    { key: "reference_operateur", label: "Réf. opérateur", value: (p) => p.reference ?? "" },
    { key: "paye_le", label: "Payé le", value: (p) => (p.payeLe ? fmtDate(p.payeLe, "dd/MM/yyyy HH:mm") : "") },
    { key: "motif_echec", label: "Motif d’échec", value: (p) => p.motifEchec ?? "" },
  ]
}

export default function View() {
  const { user } = useScope()
  return user.role === "agent" ? <AgentPay /> : <StaffPay />
}

function StaffPay() {
  const { user, lots, paiements, agents, campagnes } = useScope()
  const sp = useSearchParams()
  const { soumettreLot, validerLot, approuverLot, rejeterLot, relancerPaiement, relancerEchecs } = useOnip()
  const [lotId, setLotId] = useState<string | null>(sp.get("lot"))
  const [tab, setTab] = useState(sp.get("statut") ? "paiements" : "lots")
  const [statut, setStatut] = useState<PaiementStatut | "all">((sp.get("statut") as PaiementStatut) ?? "all")
  const [camp, setCamp] = useState("all")
  const [q, setQ] = useState("")
  const [reject, setReject] = useState<Lot | null>(null)
  const [motif, setMotif] = useState("")

  const sorted = useMemo(
    () => [...lots].sort((a, b) => Number(lotAttend(user, b)) - Number(lotAttend(user, a)) || b.creeLe.localeCompare(a.creeLe)),
    [lots, user]
  )
  const lot = lots.find((l) => l.id === lotId) ?? sorted[0]
  const lotPays = lot ? paiements.filter((p) => p.lotId === lot.id) : []
  const t = payTotals(paiements)
  const pendingLots = lots.filter((l) => !["decaisse"].includes(l.statut))
  const cols = payColumns(agents, campagnes)
  const ag = (id: string) => agents.find((a) => a.id === id)
  const cname = (id: string) => campagnes.find((c) => c.id === id)

  const filtered = useMemo(() => {
    const s = q.toLowerCase()
    return paiements
      .filter((p) => statut === "all" || p.statut === statut)
      .filter((p) => camp === "all" || p.campagneId === camp)
      .filter((p) => {
        if (!s) return true
        const a = agents.find((x) => x.id === p.agentId)
        return `${agentName(a)} ${a?.matricule} ${a?.telephone} ${p.reference ?? ""} ${p.id}`.toLowerCase().includes(s)
      })
      .sort((a, b) => Number(b.semaine.slice(1)) - Number(a.semaine.slice(1)))
  }, [paiements, statut, camp, q, agents])

  const act = (l: Lot) => {
    const total = usd(sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net))
    if (l.statut === "brouillon" || l.statut === "rejete") {
      soumettreLot(l.id)
      toast.success("Présences attestées — lot soumis au DGA", { description: `${l.id} · ${total}` })
    } else if (l.statut === "soumis") {
      validerLot(l.id)
      toast.success("Lot validé — transmis au DG pour approbation", { description: `${l.id} · ${total}` })
    } else if (l.statut === "valide_dga") {
      approuverLot(l.id)
      toast.success("Paiement ordonné", { description: `Envoi de ${total} vers M-Pesa, Orange Money, Airtel Money et Afrimoney…` })
    }
  }
  const actionLabel = (l: Lot) =>
    l.statut === "brouillon" || l.statut === "rejete"
      ? { label: "Attester les présences et soumettre", icon: FileSignature, ok: can(user, "soumettreLot") }
      : l.statut === "soumis"
        ? { label: "Valider le lot", icon: CheckCheck, ok: can(user, "validerLot") }
        : l.statut === "valide_dga"
          ? { label: "Approuver et ordonner le paiement", icon: ShieldCheck, ok: can(user, "approuverLot") }
          : null

  return (
    <>
      <PageHeader
        eyebrow="Paie"
        title="Paie des agents"
        description="Paie hebdomadaire des personnes temporaires par mobile money : attestation par le superviseur, validation par le DGA, approbation par le DG, puis décaissement et suivi des confirmations."
        actions={<ExportMenu name="paiements" title="Paiements des agents" subtitle="Toutes campagnes du périmètre" rows={filtered} columns={cols} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={CircleDollarSign} label="Total payé" value={t.paye} format={usd} hint={cdf(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="Reste à payer" value={t.reste} format={usd} hint={`${usd(t.attente)} en circuit de validation`} accent="bg-amber-500" />
        <Kpi icon={Layers} label="Lots en circuit" value={pendingLots.length} hint={`${lots.filter((l) => lotAttend(user, l)).length} en attente de votre action`} accent="bg-brand-navy" />
        <Kpi icon={AlertTriangle} label="Paiements en échec" value={t.nEchec} hint={`${usd(t.echec)} à relancer`} accent="bg-brand-red" href="/paie?statut=echec" />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList className="mb-4 h-10 rounded-xl">
          <TabsTrigger value="lots" className="rounded-lg px-4">Lots de paie</TabsTrigger>
          <TabsTrigger value="paiements" className="rounded-lg px-4">Paiements ({num(paiements.length)})</TabsTrigger>
          <TabsTrigger value="analyse" className="rounded-lg px-4">Analyse</TabsTrigger>
        </TabsList>

        <TabsContent value="lots">
          {!lot ? (
            <Empty icon={Wallet} title="Aucun lot de paie" text="Les lots sont générés chaque lundi pour la semaine écoulée." />
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_1fr]">
              <div className="card-elevated max-h-[760px] overflow-y-auto p-2">
                {sorted.map((l) => {
                  const c = cname(l.campagneId)
                  const mine = lotAttend(user, l)
                  return (
                    <button
                      key={l.id}
                      onClick={() => setLotId(l.id)}
                      className={cn("relative flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-muted/60", lot.id === l.id && "bg-accent/70 hover:bg-accent/70")}
                    >
                      {mine && <span className="absolute top-3 left-1 size-1.5 rounded-full bg-brand-gold" />}
                      <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: c?.couleur }} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">
                          {c?.nom} · {l.semaine}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">{l.periode}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs font-semibold">{usd(sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net))}</div>
                        <LotBadge s={l.statut} />
                      </div>
                    </button>
                  )
                })}
              </div>

              <div className="min-w-0 space-y-4">
                <Panel>
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="font-mono text-xs text-muted-foreground">{lot.id}</div>
                      <h2 className="font-heading text-xl font-semibold">
                        {cname(lot.campagneId)?.code} — {cname(lot.campagneId)?.nom} · {lot.semaine}
                      </h2>
                      <p className="text-xs text-muted-foreground">Période du {lot.periode}</p>
                    </div>
                    <div className="text-left md:text-right">
                      <div className="font-heading text-3xl font-bold">{usd(sumBy(lotPays, (p) => p.net), true)}</div>
                      <div className="text-xs text-muted-foreground">
                        {lotPays.length} agents · {cdf(sumBy(lotPays, (p) => p.net))}
                      </div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <LotStepper statut={lot.statut} />
                  </div>
                  {lot.motifRejet && lot.statut === "rejete" && (
                    <div className="mt-4 flex gap-2 rounded-xl border border-brand-red/30 bg-brand-red/5 p-3 text-xs">
                      <XCircle className="size-4 shrink-0 text-brand-red" /> Renvoyé : {lot.motifRejet}
                    </div>
                  )}
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-xs sm:grid-cols-4">
                    {[
                      ["Indemnités de base", sumBy(lotPays, (p) => p.base)],
                      ["Primes de performance", sumBy(lotPays, (p) => p.prime)],
                      ["Forfaits", sumBy(lotPays, (p) => p.forfait)],
                      ["Retenues", -sumBy(lotPays, (p) => p.retenue)],
                    ].map(([l, v]) => (
                      <div key={l as string}>
                        <div className="text-muted-foreground">{l}</div>
                        <div className="font-mono text-sm font-semibold">{usd(v as number, true)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {OPERATEURS.map((o) => {
                      const ps = lotPays.filter((p) => p.operateur === o.id)
                      return (
                        <div key={o.id} className="rounded-xl border p-2.5 text-xs">
                          <div className="flex items-center gap-1.5 font-medium">
                            <span className="size-2 rounded-sm" style={{ background: o.color }} /> {o.id}
                          </div>
                          <div className="mt-1 font-mono font-semibold">{usd(sumBy(ps, (p) => p.net))}</div>
                          <div className="text-[10px] text-muted-foreground">{ps.length} bénéficiaires</div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
                    {(() => {
                      const a = actionLabel(lot)
                      if (!a) return <span className="flex items-center gap-2 text-xs text-muted-foreground"><BadgeCheck className="size-4 text-emerald-600" /> {lot.statut === "decaisse" ? `Décaissé le ${fmtDate(lot.decaisseLe!, "d MMM yyyy à HH:mm")}` : "Transmission aux opérateurs en cours…"}</span>
                      if (!a.ok)
                        return (
                          <span className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Hourglass className="size-4" /> En attente : {LOT_STATUT[lot.statut].label}
                          </span>
                        )
                      return (
                        <>
                          <Button className="rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 dark:bg-sky-400 dark:text-brand-deep" onClick={() => act(lot)}>
                            <a.icon /> {a.label}
                          </Button>
                          {(lot.statut === "soumis" || lot.statut === "valide_dga") && (
                            <Button variant="outline" className="rounded-xl" onClick={() => setReject(lot)}>
                              <Undo2 /> Renvoyer au superviseur
                            </Button>
                          )}
                        </>
                      )
                    })()}
                    <div className="ml-auto">
                      <ExportMenu size="sm" label="Exporter le lot" name={`lot-${lot.id}`} title={`État de paie — lot ${lot.id}`} subtitle={`${cname(lot.campagneId)?.code} · ${lot.semaine} · ${lot.periode}`} rows={lotPays} columns={cols} />
                    </div>
                  </div>
                </Panel>

                <Panel title="Détail du lot" subtitle="Calcul par agent selon les barèmes en vigueur">
                  <div className="-mx-5 max-h-[420px] overflow-auto">
                    <table className="w-full min-w-[820px] text-sm">
                      <thead className="sticky top-0 z-10 bg-card">
                        <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                          <th className="px-5 py-2 font-medium">Agent</th>
                          <th className="py-2 font-medium">Mobile money</th>
                          <th className="py-2 text-right font-medium">Jours</th>
                          <th className="py-2 text-right font-medium">Fiches</th>
                          <th className="py-2 text-right font-medium">Base</th>
                          <th className="py-2 text-right font-medium">Prime + forfait</th>
                          <th className="py-2 text-right font-medium">Net</th>
                          <th className="px-5 py-2 font-medium">Statut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lotPays.map((p) => {
                          const a = ag(p.agentId)
                          return (
                            <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                              <td className="px-5 py-2">
                                <Link href={`/agents/${p.agentId}`} className="font-medium hover:text-brand-azure">{agentName(a)}</Link>
                                <span className="block text-[10px] text-muted-foreground">{a && FONCTIONS[a.fonction].label}</span>
                              </td>
                              <td className="text-xs">
                                {p.operateur}
                                <span className="block font-mono text-[10px] text-muted-foreground">{a?.telephone}</span>
                              </td>
                              <td className="text-right font-mono text-xs">{p.jours}</td>
                              <td className="text-right font-mono text-xs">{p.fiches}</td>
                              <td className="text-right font-mono text-xs">{usd(p.base, true)}</td>
                              <td className="text-right font-mono text-xs">{usd(p.prime + p.forfait, true)}</td>
                              <td className="text-right font-mono font-semibold">{usd(p.net, true)}</td>
                              <td className="px-5">
                                <div className="flex items-center gap-2">
                                  <PaiementBadge s={p.statut} />
                                  {p.statut === "echec" && can(user, "relancer") && (
                                    <Button size="icon-xs" variant="ghost" title="Relancer" onClick={() => { relancerPaiement(p.id); toast.success("Paiement relancé") }}>
                                      <RotateCw />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="paiements">
          <Panel>
            <div className="mb-4 flex flex-col gap-2 lg:flex-row">
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Agent, matricule, téléphone, référence opérateur…" className="h-9 rounded-xl pl-9" />
              </div>
              <Select value={camp} onValueChange={setCamp}>
                <SelectTrigger className="h-9 w-full rounded-xl lg:w-52"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les campagnes</SelectItem>
                  {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex gap-1 rounded-xl border bg-muted/40 p-1">
                {(["all", "paye", "en_attente", "echec"] as const).map((s) => (
                  <button key={s} onClick={() => setStatut(s)} className={cn("rounded-lg px-3 py-1 text-xs font-medium", statut === s ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                    {s === "all" ? "Tous" : PAIEMENT_STATUT[s].label}
                  </button>
                ))}
              </div>
              {statut === "echec" && can(user, "relancer") && filtered.length > 0 && (
                <Button className="h-9 rounded-xl" onClick={() => { const n = relancerEchecs(camp === "all" ? undefined : camp); toast.success(`${n} paiement(s) relancé(s) avec succès`) }}>
                  <Send /> Relancer tout
                </Button>
              )}
            </div>
            <div className="mb-2 flex justify-between text-xs text-muted-foreground">
              <span>{num(filtered.length)} paiement(s)</span>
              <span>
                Total : <b className="font-mono text-foreground">{usd(sumBy(filtered, (p) => p.net), true)}</b>
              </span>
            </div>
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 pb-2 font-medium">Agent</th>
                    <th className="pb-2 font-medium">Campagne · semaine</th>
                    <th className="pb-2 font-medium">Opérateur</th>
                    <th className="pb-2 text-right font-medium">Net</th>
                    <th className="pb-2 pl-4 font-medium">Statut</th>
                    <th className="px-5 pb-2 font-medium">Référence / motif</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 120).map((p) => {
                    const a = ag(p.agentId)
                    return (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-5 py-2">
                          <Link href={`/agents/${p.agentId}`} className="font-medium hover:text-brand-azure">{agentName(a)}</Link>
                          <span className="block font-mono text-[10px] text-muted-foreground">{a?.matricule}</span>
                        </td>
                        <td className="text-xs">
                          {cname(p.campagneId)?.nom} · <span className="font-mono">{p.semaine}</span>
                        </td>
                        <td className="text-xs">
                          <span className="flex items-center gap-1.5"><Smartphone className="size-3 text-muted-foreground" /> {p.operateur}</span>
                        </td>
                        <td className="text-right font-mono font-semibold">{usd(p.net, true)}</td>
                        <td className="pl-4"><PaiementBadge s={p.statut} /></td>
                        <td className="px-5 text-xs">
                          {p.reference ? <span className="font-mono">{p.reference}</span> : p.motifEchec ? <span className="text-brand-red">{p.motifEchec}</span> : <span className="text-muted-foreground">{LOT_STATUT[lots.find((l) => l.id === p.lotId)!.statut].label}</span>}
                          {p.statut === "echec" && can(user, "relancer") && (
                            <button className="ml-2 text-brand-azure hover:underline" onClick={() => { relancerPaiement(p.id); toast.success("Paiement relancé") }}>
                              Relancer
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > 120 && <p className="mt-3 text-center text-xs text-muted-foreground">120 premières lignes affichées — l’export contient les {num(filtered.length)} lignes.</p>}
          </Panel>
        </TabsContent>

        <TabsContent value="analyse">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel title="Masse salariale hebdomadaire" subtitle="Payé et reste à payer" className="xl:col-span-2">
              <PayrollWeeksChart paiements={paiements} />
            </Panel>
            <Panel title="Par opérateur" subtitle="Montants confirmés">
              <OperatorBars paiements={paiements} />
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!reject} onOpenChange={(o) => !o && setReject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renvoyer le lot {reject?.id}</DialogTitle>
            <DialogDescription>Le superviseur devra corriger puis attester à nouveau les présences.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="ex. Jours prestés incohérents pour l’équipe B (absences non déclarées)" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReject(null)}>Annuler</Button>
            <Button
              variant="destructive"
              disabled={!motif.trim()}
              onClick={() => {
                rejeterLot(reject!.id, motif.trim())
                toast("Lot renvoyé au superviseur")
                setMotif("")
                setReject(null)
              }}
            >
              Renvoyer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function AgentPay() {
  const { me, paiements, lots, campagnes, agents } = useScope()
  if (!me) return null
  const t = payTotals(paiements)
  const sorted = [...paiements].sort((a, b) => Number(b.semaine.slice(1)) - Number(a.semaine.slice(1)))
  const current = sorted.find((p) => p.statut === "en_attente")
  const lot = current && lots.find((l) => l.id === current.lotId)
  const c = campagnes.find((x) => x.id === me.campagneId)!
  return (
    <>
      <PageHeader
        eyebrow="Paie"
        title="Mes paiements"
        description={`Versements hebdomadaires sur votre compte ${me.operateur} (${me.telephone}).`}
        actions={<ExportMenu name={`releve-${me.matricule}`} title={`Relevé de paiements — ${agentName(me)}`} subtitle={`${me.matricule} · ${c.code}`} rows={sorted} columns={payColumns(agents, campagnes)} label="Mon relevé" />}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi icon={CircleDollarSign} label="Total perçu" value={t.paye} format={(n) => usd(n, true)} hint={cdf(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="En attente" value={t.attente} format={(n) => usd(n, true)} hint="Lot en circuit de validation" accent="bg-amber-500" />
        <Kpi icon={AlertTriangle} label="À relancer" value={t.echec} format={(n) => usd(n, true)} hint={t.nEchec ? "Contactez votre superviseur" : "Aucun échec"} accent="bg-brand-red" />
      </div>
      {current && lot && (
        <Panel className="mt-6" title={`Paiement en cours · ${current.semaine}`} subtitle={`${lot.periode} · ${usd(current.net, true)}`}>
          <LotStepper statut={lot.statut} />
        </Panel>
      )}
      <div className="mt-6 space-y-2">
        {sorted.map((p) => (
          <div key={p.id} className="card-elevated flex flex-wrap items-center gap-4 p-4">
            <span className="grid size-11 place-items-center rounded-xl bg-secondary font-mono text-xs font-bold">{p.semaine}</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{lots.find((l) => l.id === p.lotId)?.periode}</div>
              <div className="text-xs text-muted-foreground">
                {p.jours} jours × barème · {p.fiches} fiches{p.prime ? ` · prime ${usd(p.prime, true)}` : ""}{p.retenue ? ` · retenue ${usd(p.retenue, true)}` : ""}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{p.reference ? `${p.operateur} · réf. ${p.reference} · ${fmtDate(p.payeLe!, "d MMM à HH:mm")}` : p.motifEchec ?? LOT_STATUT[lots.find((l) => l.id === p.lotId)!.statut].label}</div>
            </div>
            <PaiementBadge s={p.statut} />
            <div className="w-28 text-right font-heading text-lg font-bold">{usd(p.net, true)}</div>
          </div>
        ))}
      </div>
    </>
  )
}
