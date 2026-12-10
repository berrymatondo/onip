"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useMemo, useRef, useState } from "react"
import { AlertTriangle, BadgeCheck, CheckCheck, CircleDollarSign, ClipboardCheck, FileSignature, Hourglass, Layers, MessageSquareText, Paperclip, RotateCw, Search, Send, ShieldCheck, Undo2, Wallet, XCircle } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, isTerrain, lotAttend, useScope } from "@/lib/scope"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { payTotals, sumBy } from "@/lib/metrics"
import { CANAL_ORDER, CANAUX, canalDetail, FONCTIONS, LOT_STATUT, PAIEMENT_STATUT, ROLES, SUPERVISEURS, USERS } from "@/lib/referentiels"
import { fmtEquivalent, fmtDate, num, fmtMontant } from "@/lib/format"
import type { Canal, Lot, PaiementStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CANAL_ICON, CanalTag, Empty, ExportMenu, Kpi, LotBadge, LotStepper, PageHeader, PaiementBadge, Panel } from "@/components/platform/bits"
import { CanalBars, PayrollWeeksChart } from "@/components/platform/charts"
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
    { key: "mode", label: "Mode de règlement", value: (p) => CANAUX[p.canal].label },
    { key: "moyen", label: "Opérateur / banque / caisse", value: (p) => canalDetail(p) },
    { key: "jours", label: "Jours", value: (p) => p.jours },
    { key: "fiches", label: "Fiches", value: (p) => p.fiches },
    { key: "base_usd", label: "Base (USD)", value: (p) => p.base },
    { key: "prime_usd", label: "Prime (USD)", value: (p) => p.prime },
    { key: "forfait_usd", label: "Forfait (USD)", value: (p) => p.forfait },
    { key: "retenue_usd", label: "Retenue (USD)", value: (p) => p.retenue },
    { key: "net_usd", label: "Net (USD)", value: (p) => p.net },
    { key: "statut", label: "Statut", value: (p) => PAIEMENT_STATUT[p.statut].label },
    { key: "reference_operateur", label: "Réf. de règlement", value: (p) => p.reference ?? "" },
    { key: "paye_le", label: "Payé le", value: (p) => (p.payeLe ? fmtDate(p.payeLe, "dd/MM/yyyy HH:mm") : "") },
    { key: "motif_echec", label: "Motif d’échec", value: (p) => p.motifEchec ?? "" },
  ]
}

export default function View() {
  const { user } = useScope()
  return isTerrain(user.role) ? <AgentPay /> : <StaffPay />
}

function StaffPay() {
  const { user, lots, paiements, agents, campagnes } = useScope()
  const sp = useSearchParams()
  const { validerLot, approuverLot, rejeterLot, relancerPaiement, relancerEchecs } = useOnip()
  const zonesAll = useOnip((s) => s.zones)
  const groupesAll = useOnip((s) => s.groupes)
  const [attester, setAttester] = useState<Lot | null>(null)
  const [confirmer, setConfirmer] = useState<Lot | null>(null)
  const [lotId, setLotId] = useState<string | null>(sp.get("lot"))
  const detailRef = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState(sp.get("statut") ? "paiements" : "lots")
  const [statut, setStatut] = useState<PaiementStatut | "all">((sp.get("statut") as PaiementStatut) ?? "all")
  const [camp, setCamp] = useState("all")
  const [canal, setCanal] = useState<Canal | "all">("all")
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
      .filter((p) => canal === "all" || p.canal === canal)
      .filter((p) => {
        if (!s) return true
        const a = agents.find((x) => x.id === p.agentId)
        return `${agentName(a)} ${a?.matricule} ${a?.telephone} ${p.reference ?? ""} ${p.id} ${canalDetail(p)}`.toLowerCase().includes(s)
      })
      .sort((a, b) => Number(b.semaine.slice(1)) - Number(a.semaine.slice(1)))
  }, [paiements, statut, camp, canal, q, agents])

  const act = (l: Lot) => {
    const total = fmtMontant(sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net))
    // Garder ce lot affiché après l’action (sinon la liste se retrie et un autre lot s’affiche).
    setLotId(l.id)
    if (l.statut === "brouillon" || l.statut === "rejete") setAttester(l)
    else if (l.statut === "soumis") {
      validerLot(l.id)
      toast.success("Lot validé — transmis au DG pour l’approbation des montants", { description: `${l.id} · ${total}` })
    } else if (l.statut === "valide_finances") {
      approuverLot(l.id)
      toast.success("Montants approuvés — paiement à exécuter par les personnes habilitées", { description: `${l.id} · ${total}` })
    } else if (l.statut === "approuve_dg") setConfirmer(l)
  }
  const actionLabel = (l: Lot) =>
    l.statut === "brouillon" || l.statut === "rejete"
      ? { label: l.statut === "rejete" ? "Corriger et soumettre à nouveau" : "Attester la fin des travaux et soumettre", icon: FileSignature, ok: can(user, "soumettreLot") }
      : l.statut === "soumis"
        ? { label: "Valider le lot", icon: CheckCheck, ok: can(user, "validerLot") }
        : l.statut === "valide_finances"
          ? { label: "Approuver les montants", icon: ShieldCheck, ok: can(user, "approuverLot") }
          : l.statut === "approuve_dg"
            ? { label: "Confirmer les paiements exécutés", icon: ClipboardCheck, ok: can(user, "confirmerPaiement") }
            : null

  return (
    <>
      <PageHeader
        eyebrow="Paie"
        title="Paie des agents"
        description="Circuit des lots : le superviseur atteste la fin des travaux et joint les fiches de présence ; la DGA Finances valide ou renvoie avec une note motivée ; le DG approuve les montants ; les personnes habilitées par l’ONIP paient hors plateforme, puis la confirmation alimente le journal et actualise les montants payés."
        actions={<ExportMenu name="paiements" title="Paiements des agents" subtitle="Toutes campagnes du périmètre" rows={filtered} columns={cols} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={CircleDollarSign} label="Total payé" value={t.paye} format={fmtMontant} hint={fmtEquivalent(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="Reste à payer" value={t.reste} format={fmtMontant} hint={`${fmtMontant(t.attente)} en circuit de validation`} accent="bg-amber-500" />
        <Kpi icon={Layers} label="Lots en circuit" value={pendingLots.length} hint={`${lots.filter((l) => lotAttend(user, l)).length} en attente de votre action`} accent="bg-brand-navy" />
        <Kpi icon={AlertTriangle} label="Paiements en échec" value={t.nEchec} hint={`${fmtMontant(t.echec)} à relancer`} accent="bg-brand-red" href="/paie?statut=echec" />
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
              <div className="card-elevated max-h-[50dvh] overflow-y-auto p-2 xl:max-h-[760px]">
                {sorted.map((l) => {
                  const c = cname(l.campagneId)
                  const mine = lotAttend(user, l)
                  return (
                    <button
                      key={l.id}
                      onClick={() => {
                        setLotId(l.id)
                        // Téléphone et tablette : le détail est sous la liste, on l’amène à l’écran.
                        if (!matchMedia("(min-width: 80rem)").matches) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
                      }}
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
                        <div className="font-mono text-xs font-semibold">{fmtMontant(sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net))}</div>
                        <LotBadge s={l.statut} />
                      </div>
                    </button>
                  )
                })}
              </div>

              <div ref={detailRef} className="min-w-0 scroll-mt-20 space-y-4">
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
                      <div className="font-heading text-3xl font-bold">{fmtMontant(sumBy(lotPays, (p) => p.net), true)}</div>
                      <div className="text-xs text-muted-foreground">
                        {lotPays.length} agents · {fmtEquivalent(sumBy(lotPays, (p) => p.net))}
                      </div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <LotStepper statut={lot.statut} />
                  </div>
                  {lot.motifRejet && lot.statut === "rejete" && (
                    <div className="mt-4 flex gap-2 rounded-xl border border-brand-red/30 bg-brand-red/5 p-3 text-xs">
                      <XCircle className="size-4 shrink-0 text-brand-red" /> Renvoyé par la DGA Finances : {lot.motifRejet}
                    </div>
                  )}
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border p-3 text-xs">
                      <div className="mb-1.5 flex items-center gap-1.5 font-semibold"><ClipboardCheck className="size-3.5" /> Attestation du superviseur</div>
                      {lot.attestation ? (
                        <>
                          <p className="text-muted-foreground">
                            Fin des travaux attestée le {fmtDate(lot.attestation.le, "d MMM à HH:mm")} par {SUPERVISEURS[lot.attestation.par] ?? USERS.find((u) => u.id === lot.attestation!.par)?.nom ?? lot.attestation.par} — {lot.attestation.zoneIds.length} zone(s) :{" "}
                            {lot.attestation.zoneIds.map((z) => zonesAll.find((x) => x.id === z)?.nom).filter(Boolean).join(", ") || "—"}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {lot.attestation.fiches.map((f) => (
                              <span key={f} className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px]"><Paperclip className="size-3" />{f}</span>
                            ))}
                          </div>
                        </>
                      ) : (
                        <p className="text-muted-foreground">
                          Non attestée. Fiches de présence reçues des chefs d’équipe : {(lot.presences ?? []).length}/{groupesAll.filter((g) => g.campagneId === lot.campagneId).length}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border p-3 text-xs">
                      <div className="mb-1.5 flex items-center gap-1.5 font-semibold"><MessageSquareText className="size-3.5" /> Notes du circuit</div>
                      {(lot.historique ?? []).length === 0 ? (
                        <p className="text-muted-foreground">Aucune note.</p>
                      ) : (
                        <ol className="max-h-28 space-y-1 overflow-y-auto">
                          {[...(lot.historique ?? [])].reverse().map((h, i) => (
                            <li key={i}><span className="text-muted-foreground">{fmtDate(h.at, "d MMM HH:mm")} · {ROLES[h.role].short} — </span>{h.texte}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-xs sm:grid-cols-4">
                    {[
                      ["Indemnités de base", sumBy(lotPays, (p) => p.base)],
                      ["Primes de performance", sumBy(lotPays, (p) => p.prime)],
                      ["Forfaits", sumBy(lotPays, (p) => p.forfait)],
                      ["Retenues", -sumBy(lotPays, (p) => p.retenue)],
                    ].map(([l, v]) => (
                      <div key={l as string}>
                        <div className="text-muted-foreground">{l}</div>
                        <div className="font-mono text-sm font-semibold">{fmtMontant(v as number, true)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {CANAL_ORDER.map((c) => {
                      const ps = lotPays.filter((p) => p.canal === c)
                      const Icon = CANAL_ICON[c]
                      return (
                        <div key={c} className="rounded-xl border p-2.5 text-xs">
                          <div className="flex items-center gap-1.5 font-medium">
                            <Icon className="size-3.5" style={{ color: CANAUX[c].color }} /> {CANAUX[c].label}
                          </div>
                          <div className="mt-1 font-mono font-semibold">{fmtMontant(sumBy(ps, (p) => p.net))}</div>
                          <div className="text-[10px] text-muted-foreground">{ps.length} bénéficiaires</div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
                    {(() => {
                      const a = actionLabel(lot)
                      if (!a) return <span className="flex items-center gap-2 text-xs text-muted-foreground"><BadgeCheck className="size-4 text-emerald-600" /> Paiements confirmés le {fmtDate(lot.decaisseLe!, "d MMM yyyy à HH:mm")} — montants payés actualisés</span>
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
                          {lot.statut === "soumis" && (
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
                  <div className="-mx-4 sm:-mx-5 max-h-[420px] overflow-auto">
                    <table className="mh-2 mh-3 mh-4 mh-5 mh-6 w-full text-sm md:min-w-[820px]">
                      <thead className="sticky top-0 z-10 bg-card">
                        <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                          <th className="px-5 py-2 font-medium">Agent</th>
                          <th className="py-2 font-medium">Mode de règlement</th>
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
                                <span className="block text-[10px] text-muted-foreground md:hidden">{CANAUX[p.canal].short} · {canalDetail(p)} · {p.jours} j · {p.fiches} fiches</span>
                              </td>
                              <td>
                                <CanalTag x={p} sub={<span className="font-mono">{a?.telephone}</span>} />
                              </td>
                              <td className="text-right font-mono text-xs">{p.jours}</td>
                              <td className="text-right font-mono text-xs">{p.fiches}</td>
                              <td className="text-right font-mono text-xs">{fmtMontant(p.base, true)}</td>
                              <td className="text-right font-mono text-xs">{fmtMontant(p.prime + p.forfait, true)}</td>
                              <td className="text-right font-mono font-semibold">{fmtMontant(p.net, true)}</td>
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
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Agent, matricule, téléphone, banque, référence…" className="h-9 rounded-xl pl-9" />
              </div>
              <Select value={camp} onValueChange={setCamp}>
                <SelectTrigger className="h-9 w-full rounded-xl lg:w-52"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les campagnes</SelectItem>
                  {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={canal} onValueChange={(v) => setCanal(v as Canal | "all")}>
                <SelectTrigger className="h-9 w-full rounded-xl lg:w-48" aria-label="Mode de règlement"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les modes</SelectItem>
                  {CANAL_ORDER.map((c) => <SelectItem key={c} value={c}>{CANAUX[c].label}</SelectItem>)}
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
                Total : <b className="font-mono text-foreground">{fmtMontant(sumBy(filtered, (p) => p.net), true)}</b>
              </span>
            </div>
            <div className="-mx-4 sm:-mx-5 overflow-x-auto">
              <table className="mh-2 mh-3 mh-6 w-full text-sm md:min-w-[900px]">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 pb-2 font-medium">Agent</th>
                    <th className="pb-2 font-medium">Campagne · semaine</th>
                    <th className="pb-2 font-medium">Mode de règlement</th>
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
                          <span className="block text-[10px] text-muted-foreground md:hidden">{cname(p.campagneId)?.nom} · {p.semaine} · {CANAUX[p.canal].short}</span>
                          {p.motifEchec && <span className="block text-[10px] text-brand-red md:hidden">{p.motifEchec}</span>}
                        </td>
                        <td className="text-xs">
                          {cname(p.campagneId)?.nom} · <span className="font-mono">{p.semaine}</span>
                        </td>
                        <td>
                          <CanalTag x={p} />
                        </td>
                        <td className="text-right font-mono font-semibold">{fmtMontant(p.net, true)}</td>
                        <td className="pl-4 max-md:pr-4">
                          <PaiementBadge s={p.statut} />
                          {p.statut === "echec" && can(user, "relancer") && (
                            <button className="mt-1 block text-xs text-brand-azure hover:underline md:hidden" onClick={() => { relancerPaiement(p.id); toast.success("Paiement relancé") }}>
                              Relancer
                            </button>
                          )}
                        </td>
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
            <Panel title="Par mode de règlement" subtitle="Montants confirmés · mobile money, banque, espèces">
              <CanalBars paiements={paiements} />
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      {attester && <AttestationDialog lot={attester} onClose={() => setAttester(null)} />}
      {confirmer && <ConfirmationDialog lot={confirmer} onClose={() => setConfirmer(null)} />}

      <Dialog open={!!reject} onOpenChange={(o) => !o && setReject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renvoyer le lot {reject?.id}</DialogTitle>
            <DialogDescription>Note motivant les corrections : le superviseur corrige puis soumet à nouveau le lot.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="ex. Jours prestés incohérents pour l’équipe B (absences non déclarées)" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReject(null)}>Annuler</Button>
            <Button
              variant="destructive"
              disabled={motif.trim().length < 10}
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

function PaySemaine({ canal, semaine }: { canal: Canal; semaine: string }) {
  const Icon = CANAL_ICON[canal]
  return (
    <span className="relative grid size-11 place-items-center rounded-xl bg-secondary font-mono text-xs font-bold">
      {semaine}
      <Icon className="absolute -right-1 -bottom-1 size-4 rounded-full bg-card p-0.5" style={{ color: CANAUX[canal].color }} aria-label={CANAUX[canal].label} />
    </span>
  )
}

/** Chef d’équipe : transmission de la fiche de présence de son équipe au superviseur. */
function PresencesEquipe() {
  const { me, lots, groupes, campagnes } = useScope()
  const transmettre = useOnip((s) => s.transmettrePresence)
  const g = groupes.find((x) => x.id === me?.groupeId)
  if (!g) return null
  const ouverts = lots.filter((l) => l.campagneId === g.campagneId && (l.statut === "brouillon" || l.statut === "rejete"))
  return (
    <Panel className="mt-6" title={`Fiches de présence · ${g.nom}`} subtitle="Transmises au superviseur, qui les joint au lot lors de l’attestation">
      {ouverts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun lot en attente d’attestation pour votre campagne.</p>
      ) : (
        <div className="space-y-2">
          {ouverts.map((l) => {
            const ok = (l.presences ?? []).includes(g.id)
            return (
              <div key={l.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
                <span className="grid size-9 place-items-center rounded-lg bg-secondary font-mono text-[11px] font-bold">{l.semaine}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{campagnes.find((c) => c.id === l.campagneId)?.code} · {l.periode}</div>
                  <div className="text-[11px] text-muted-foreground">{LOT_STATUT[l.statut].label}</div>
                </div>
                {ok ? (
                  <span className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><BadgeCheck className="size-4" /> Fiche transmise</span>
                ) : (
                  <Button size="sm" className="rounded-lg" onClick={() => { transmettre(l.id, g.id); toast.success("Fiche de présence transmise au superviseur") }}>
                    <Send /> Transmettre la fiche de présence
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

function AttestationDialog({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const zones = useOnip((s) => s.zones)
  const groupes = useOnip((s) => s.groupes)
  const campagnes = useOnip((s) => s.campagnes)
  const soumettre = useOnip((s) => s.soumettreLot)
  const cz = zones.filter((z) => z.campagneId === lot.campagneId)
  const cg = groupes.filter((g) => g.campagneId === lot.campagneId)
  const [zoneIds, setZoneIds] = useState<Set<string>>(new Set(lot.attestation?.zoneIds ?? cz.filter((z) => z.statut === "terminee").map((z) => z.id)))
  const recues = cg.filter((g) => (lot.presences ?? []).includes(g.id))
  const [fiches, setFiches] = useState<string[]>(lot.attestation?.fiches ?? recues.map((g) => `presences-${lot.id}-${g.nom.toLowerCase().replace(/\s+/g, "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "")}.pdf`))
  const [note, setNote] = useState("")
  const [atteste, setAtteste] = useState(false)
  const c = campagnes.find((x) => x.id === lot.campagneId)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Attester la fin des travaux · {lot.id}</DialogTitle>
          <DialogDescription>{c?.code} — {c?.nom} · {lot.periode}. Cochez les zones concernées, joignez les fiches de présence puis soumettez le lot à la DGA Finances.</DialogDescription>
        </DialogHeader>
        {lot.motifRejet && <p className="rounded-lg bg-brand-red/5 px-3 py-2 text-xs text-brand-red">Note de la DGA Finances : {lot.motifRejet}</p>}
        <div className="space-y-4">
          <div>
            <Label className="mb-1.5 text-xs">Zones où les travaux sont terminés</Label>
            <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-3">
              {cz.map((z) => (
                <label key={z.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-muted">
                  <Checkbox checked={zoneIds.has(z.id)} onCheckedChange={(v) => setZoneIds((s) => { const n = new Set(s); if (v) n.add(z.id); else n.delete(z.id); return n })} />
                  {z.nom}
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-1.5 text-xs">Fiches de présence jointes ({fiches.length}) · reçues des chefs d’équipe : {recues.length}/{cg.length}</Label>
            <div className="flex flex-wrap gap-1.5">
              {fiches.map((f) => (
                <span key={f} className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-[10px]">
                  <Paperclip className="size-3" /> {f}
                  <button className="ml-1 text-muted-foreground hover:text-brand-red" onClick={() => setFiches((x) => x.filter((y) => y !== f))} aria-label={`Retirer ${f}`}>×</button>
                </span>
              ))}
              <label className="cursor-pointer rounded-md border border-dashed px-2 py-0.5 text-[11px] text-brand-azure hover:bg-muted">
                + Joindre un fichier
                <input type="file" multiple accept=".pdf,image/*" className="hidden" onChange={(e) => setFiches((x) => [...new Set([...x, ...Array.from(e.target.files ?? []).map((f) => f.name)])])} />
              </label>
            </div>
          </div>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={lot.statut === "rejete" ? "Corrections apportées (obligatoire)" : "Observation (facultatif)"} />
          <label className="flex items-start gap-2 text-xs">
            <Checkbox checked={atteste} onCheckedChange={(v) => setAtteste(!!v)} className="mt-0.5" />
            J’atteste la fin des travaux dans les zones cochées et l’exactitude des présences jointes.
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            disabled={!atteste || !zoneIds.size || !fiches.length || (lot.statut === "rejete" && !note.trim())}
            onClick={() => {
              soumettre(lot.id, { zoneIds: [...zoneIds], fiches, note: note.trim() || undefined })
              toast.success(lot.statut === "rejete" ? "Lot corrigé et soumis à nouveau à la DGA Finances" : "Fin des travaux attestée — lot soumis à la DGA Finances", { description: `${zoneIds.size} zone(s) · ${fiches.length} fiche(s) de présence` })
              onClose()
            }}
          >
            <FileSignature /> Soumettre le lot
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmationDialog({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const tous = useOnip((s) => s.paiements)
  const paiements = useMemo(() => tous.filter((p) => p.lotId === lot.id && p.statut === "en_attente"), [tous, lot.id])
  const agents = useOnip((s) => s.agents)
  const confirmer = useOnip((s) => s.confirmerPaiements)
  const [reference, setReference] = useState("")
  const [echecs, setEchecs] = useState<Set<string>>(new Set())
  const [motif, setMotif] = useState("")
  const [q, setQ] = useState("")
  const total = sumBy(paiements.filter((p) => !echecs.has(p.id)), (p) => p.net)
  const shown = paiements.filter((p) => !q || agentName(agents.find((a) => a.id === p.agentId)).toLowerCase().includes(q.toLowerCase()))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Confirmer les paiements · {lot.id}</DialogTitle>
          <DialogDescription>Les paiements ont été exécutés hors plateforme par les personnes habilitées par l’ONIP. Indiquez la référence de l’ordre de paiement et signalez les éventuels échecs.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Référence de l’ordre / du bordereau de paiement</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} placeholder="ex. OP-2026-1142" />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium">Paiements non aboutis (facultatif) — {echecs.size} coché(s)</span>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer…" className="h-7 w-40 text-xs" />
            </div>
            <div className="max-h-44 overflow-y-auto rounded-xl border p-1">
              {shown.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-muted">
                  <Checkbox checked={echecs.has(p.id)} onCheckedChange={(v) => setEchecs((s) => { const n = new Set(s); if (v) n.add(p.id); else n.delete(p.id); return n })} />
                  <span className="flex-1 truncate">{agentName(agents.find((a) => a.id === p.agentId))}</span>
                  <span className="text-muted-foreground">{CANAUX[p.canal].short}</span>
                  <span className="w-20 text-right font-mono">{fmtMontant(p.net, true)}</span>
                </label>
              ))}
            </div>
          </div>
          {echecs.size > 0 && <Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Motif des échecs (ex. numéro non enregistré chez l’opérateur)" className="text-xs" />}
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs">
            {paiements.length - echecs.size} paiement(s) confirmé(s) pour <b className="font-mono">{fmtMontant(total, true)}</b> — enregistrés au journal et ajoutés aux montants payés du suivi budgétaire.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            disabled={reference.trim().length < 3}
            onClick={() => {
              confirmer(lot.id, { reference: reference.trim(), echecs: [...echecs], motif: motif.trim() || undefined })
              toast.success("Paiements confirmés", { description: `${lot.id} · ${fmtMontant(total)} payés${echecs.size ? ` · ${echecs.size} échec(s) à reprendre` : ""}` })
              onClose()
            }}
          >
            <ClipboardCheck /> Confirmer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AgentPay() {
  const { me, paiements, lots, campagnes, agents, user } = useScope()
  if (!me) return null
  const t = payTotals(paiements)
  const sorted = [...paiements].sort((a, b) => Number(b.semaine.slice(1)) - Number(a.semaine.slice(1)))
  const current = sorted.find((p) => p.statut === "en_attente")
  const lot = current && lots.find((l) => l.id === current.lotId)
  const c = campagnes.find((x) => x.id === me.campagneId)
  return (
    <>
      <PageHeader
        eyebrow="Paie"
        title="Mes paiements"
        description={`Versements hebdomadaires — mode de règlement actuel : ${CANAUX[me.canal].label} (${me.canal === "mobile_money" ? `${me.operateur} · ${me.telephone}` : canalDetail(me)}). L’historique indique le mode utilisé pour chaque paiement.`}
        actions={<ExportMenu name={`releve-${me.matricule}`} title={`Relevé de paiements — ${agentName(me)}`} subtitle={`${me.matricule} · ${c?.code ?? ""}`} rows={sorted} columns={payColumns(agents, campagnes)} label="Mon relevé" />}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Kpi className="col-span-2 sm:col-span-1" icon={CircleDollarSign} label="Total perçu" value={t.paye} format={(n) => fmtMontant(n, true)} hint={fmtEquivalent(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="En attente" value={t.attente} format={(n) => fmtMontant(n, true)} hint="Lot en circuit de validation" accent="bg-amber-500" />
        <Kpi icon={AlertTriangle} label="À relancer" value={t.echec} format={(n) => fmtMontant(n, true)} hint={t.nEchec ? "Contactez votre superviseur" : "Aucun échec"} accent="bg-brand-red" />
      </div>
      {user.role === "chef_equipe" && <PresencesEquipe />}
      {current && lot && (
        <Panel className="mt-6" title={`Paiement en cours · ${current.semaine}`} subtitle={`${lot.periode} · ${fmtMontant(current.net, true)}`}>
          <LotStepper statut={lot.statut} />
        </Panel>
      )}
      <div className="mt-6 space-y-2">
        {sorted.map((p) => (
          <div key={p.id} className="card-elevated flex flex-wrap items-center gap-4 p-4">
            <PaySemaine canal={p.canal} semaine={p.semaine} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{lots.find((l) => l.id === p.lotId)?.periode}</div>
              <div className="text-xs text-muted-foreground">
                {p.jours} jours × barème · {p.fiches} fiches{p.prime ? ` · prime ${fmtMontant(p.prime, true)}` : ""}{p.retenue ? ` · retenue ${fmtMontant(p.retenue, true)}` : ""}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{p.reference ? `${CANAUX[p.canal].short} · ${canalDetail(p)} · réf. ${p.reference} · ${fmtDate(p.payeLe!, "d MMM à HH:mm")}` : p.motifEchec ?? `${CANAUX[p.canal].short} · ${LOT_STATUT[lots.find((l) => l.id === p.lotId)!.statut].label}`}</div>
            </div>
            <PaiementBadge s={p.statut} />
            <div className="w-28 text-right font-heading text-lg font-bold">{fmtMontant(p.net, true)}</div>
          </div>
        ))}
      </div>
    </>
  )
}
