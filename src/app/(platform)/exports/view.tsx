"use client"
/* eslint-disable @typescript-eslint/no-explicit-any -- jeux de données hétérogènes exportés par la même grille */

import { useState } from "react"
import { Flag, History, Layers, Map as MapIcon, Scale, Users, UsersRound, Wallet } from "lucide-react"
import { useOnip } from "@/lib/store"
import { agentName, isDirection, useScope } from "@/lib/scope"
import { campagneMetrics, sumBy } from "@/lib/metrics"
import { AGENT_STATUT, CAMPAGNE_STATUT, CANAUX, canalDetail, FONCTIONS, LOT_STATUT, MODE_LABEL, PAIEMENT_STATUT, ROLES, SUPERVISEURS, ZONE_STATUT } from "@/lib/referentiels"
import { fmtDate, num } from "@/lib/format"
import { FORMAT_INFO, FORMAT_ORDER, type Column } from "@/lib/export"
import { cn } from "@/lib/utils"
import type { Canal } from "@/lib/types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FORMAT_ICON, PageHeader, Panel, useExport } from "@/components/platform/bits"

type Dataset = { id: string; label: string; desc: string; icon: React.ElementType; rows: unknown[]; columns: Column<never>[]; dir?: boolean }

export default function View() {
  const { user, campagnes, zones, agents, groupes, paiements, lots, categories, affectations } = useScope()
  const evenements = useOnip((s) => s.evenements)
  const [camp, setCamp] = useState("all")
  const run = useExport()
  const inC = <T extends { campagneId: string }>(x: T) => camp === "all" || x.campagneId === camp
  const cc = (id: string) => campagnes.find((c) => c.id === id)
  const ag = (id: string) => agents.find((a) => a.id === id)
  const scopeLabel = camp === "all" ? "Toutes campagnes du périmètre" : `${cc(camp)?.code} — ${cc(camp)?.nom}`

  const ds = (x: Omit<Dataset, "columns"> & { columns: Column<any>[] }) => x as Dataset
  const datasets: Dataset[] = [
    ds({
      id: "synthese", label: "Synthèse de pilotage", desc: "Une ligne par campagne : zones par statut, couverture, effectifs, budget, payé et reste à payer.", icon: Flag,
      rows: campagnes.filter((c) => camp === "all" || c.id === camp).map((c) => ({ c, m: campagneMetrics(c, zones, agents, paiements, affectations) })),
      columns: [
        { key: "code", label: "Code", value: (r: any) => r.c.code },
        { key: "campagne", label: "Campagne", value: (r: any) => r.c.nom },
        { key: "statut", label: "Statut", value: (r: any) => CAMPAGNE_STATUT[r.c.statut as keyof typeof CAMPAGNE_STATUT].label },
        { key: "zones_preparation", label: "Zones en préparation", value: (r: any) => r.m.counts.preparation },
        { key: "zones_en_cours", label: "Zones en cours", value: (r: any) => r.m.counts.en_cours },
        { key: "zones_terminees", label: "Zones terminées", value: (r: any) => r.m.counts.terminee },
        { key: "menages", label: "Ménages recensés", value: (r: any) => r.m.menages },
        { key: "couverture", label: "Couverture (%)", value: (r: any) => Math.round(r.m.couverture * 1000) / 10 },
        { key: "agents", label: "Agents actifs", value: (r: any) => r.m.actifs },
        { key: "budget", label: "Budget (USD)", value: (r: any) => r.c.budgetUSD },
        { key: "paye", label: "Payé (USD)", value: (r: any) => Math.round(r.m.pay.paye) },
        { key: "reste", label: "Reste à payer (USD)", value: (r: any) => Math.round(r.m.pay.reste) },
      ],
    }),
    ds({
      id: "zones", label: "Avancement des zones", desc: "Statut de chaque zone, objectifs et ménages recensés.", icon: MapIcon, rows: zones.filter(inC),
      columns: [
        { key: "campagne", label: "Campagne", value: (z) => cc(z.campagneId)?.code },
        { key: "zone", label: "Zone", value: (z) => z.nom },
        { key: "statut", label: "Statut", value: (z) => ZONE_STATUT[z.statut as keyof typeof ZONE_STATUT].label },
        { key: "objectif", label: "Objectif", value: (z) => z.objectifMenages },
        { key: "menages", label: "Ménages", value: (z) => z.menagesRecenses },
        { key: "adresses", label: "Adresses", value: (z) => z.adressesAttribuees },
      ],
    }),
    ds({
      id: "agents", label: "Registre des agents", desc: "Fiches agents : identité, fonction, affectation, téléphone et mode de règlement (mobile money, banque, espèces).", icon: Users, rows: agents.filter(inC),
      columns: [
        { key: "matricule", label: "Matricule", value: (a) => a.matricule },
        { key: "nom", label: "Nom complet", value: (a) => agentName(a) },
        { key: "sexe", label: "Sexe", value: (a) => a.sexe },
        { key: "fonction", label: "Fonction", value: (a) => FONCTIONS[a.fonction as keyof typeof FONCTIONS].label },
        { key: "campagne", label: "Campagne", value: (a) => cc(a.campagneId)?.code },
        { key: "equipe", label: "Équipe", value: (a) => groupes.find((g) => g.id === a.groupeId)?.nom },
        { key: "telephone", label: "Téléphone", value: (a) => a.telephone },
        { key: "operateur", label: "Opérateur", value: (a) => a.operateur },
        { key: "mode", label: "Mode de règlement", value: (a) => CANAUX[a.canal as Canal].label },
        { key: "moyen", label: "Banque / caisse", value: (a) => (a.canal === "mobile_money" ? "" : canalDetail(a)) },
        { key: "statut", label: "Statut", value: (a) => AGENT_STATUT[a.statut as keyof typeof AGENT_STATUT].label },
        { key: "fiches", label: "Fiches", value: (a) => a.fiches },
        { key: "jours", label: "Jours", value: (a) => a.joursPrestes },
      ],
    }),
    ds({
      id: "groupes", label: "Groupes d’agents", desc: "Équipes, superviseurs, chefs d’équipe, effectifs et zones affectées.", icon: UsersRound, rows: groupes.filter(inC),
      columns: [
        { key: "campagne", label: "Campagne", value: (g) => cc(g.campagneId)?.code },
        { key: "groupe", label: "Groupe", value: (g) => g.nom },
        { key: "superviseur", label: "Superviseur", value: (g) => SUPERVISEURS[g.superviseurId] },
        { key: "chef", label: "Chef d’équipe", value: (g) => agentName(ag(g.chefId)) },
        { key: "effectif", label: "Effectif", value: (g) => agents.filter((a) => a.groupeId === g.id).length },
        { key: "zones", label: "Zones", value: (g) => zones.filter((z) => z.groupeId === g.id).map((z) => z.nom).join(", ") },
      ],
    }),
    ds({
      id: "paiements", label: "Paiements des agents", desc: "Toutes les lignes de paie : calcul, mode de règlement (mobile money, banque, espèces), statut et référence.", icon: Wallet, rows: paiements.filter(inC),
      columns: [
        { key: "lot", label: "Lot", value: (p) => p.lotId },
        { key: "semaine", label: "Semaine", value: (p) => p.semaine },
        { key: "matricule", label: "Matricule", value: (p) => ag(p.agentId)?.matricule },
        { key: "agent", label: "Agent", value: (p) => agentName(ag(p.agentId)) },
        { key: "mode", label: "Mode de règlement", value: (p) => CANAUX[p.canal as Canal].label },
        { key: "moyen", label: "Opérateur / banque / caisse", value: (p) => canalDetail(p) },
        { key: "telephone", label: "Téléphone", value: (p) => ag(p.agentId)?.telephone },
        { key: "jours", label: "Jours", value: (p) => p.jours },
        { key: "net", label: "Net (USD)", value: (p) => p.net },
        { key: "statut", label: "Statut", value: (p) => PAIEMENT_STATUT[p.statut as keyof typeof PAIEMENT_STATUT].label },
        { key: "reference", label: "Réf. de règlement", value: (p) => p.reference ?? p.motifEchec ?? "" },
      ],
    }),
    ds({
      id: "lots", label: "Lots de paie", desc: "Circuit : dates d’attestation, de validation (DGA Finances), d’approbation (DG) et de confirmation des paiements.", icon: Layers, rows: lots.filter(inC),
      columns: [
        { key: "lot", label: "Lot", value: (l) => l.id },
        { key: "campagne", label: "Campagne", value: (l) => cc(l.campagneId)?.code },
        { key: "periode", label: "Période", value: (l) => l.periode },
        { key: "statut", label: "Statut", value: (l) => LOT_STATUT[l.statut as keyof typeof LOT_STATUT].label },
        { key: "montant", label: "Montant (USD)", value: (l) => Math.round(sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net) * 100) / 100 },
        { key: "beneficiaires", label: "Bénéficiaires", value: (l) => paiements.filter((p) => p.lotId === l.id).length },
        { key: "soumis", label: "Soumis le", value: (l) => (l.soumisLe ? fmtDate(l.soumisLe, "dd/MM/yyyy") : "") },
        { key: "valide", label: "Validé le (DGA Finances)", value: (l) => (l.valideLe ? fmtDate(l.valideLe, "dd/MM/yyyy") : "") },
        { key: "approuve", label: "Approuvé le (DG)", value: (l) => (l.approuveLe ? fmtDate(l.approuveLe, "dd/MM/yyyy") : "") },
        { key: "decaisse", label: "Paiements confirmés le", value: (l) => (l.decaisseLe ? fmtDate(l.decaisseLe, "dd/MM/yyyy") : "") },
        { key: "fiches", label: "Fiches de présence jointes", value: (l) => (l.attestation?.fiches ?? []).join(", ") },
      ],
    }),
    ds({
      id: "baremes", label: "Catégories de paiement", desc: "Barèmes de rémunération en vigueur.", icon: Scale, rows: categories, dir: true,
      columns: [
        { key: "code", label: "Code", value: (c) => c.code },
        { key: "libelle", label: "Catégorie", value: (c) => c.libelle },
        { key: "mode", label: "Mode", value: (c) => MODE_LABEL[c.mode as keyof typeof MODE_LABEL] },
        { key: "montant", label: "Montant (USD)", value: (c) => c.montantUSD },
      ],
    }),
    ds({
      id: "journal", label: "Journal d’activité", desc: "Traçabilité des opérations : auteur, rôle, action, horodatage.", icon: History, rows: evenements, dir: true,
      columns: [
        { key: "date", label: "Date", value: (e) => fmtDate(e.at, "dd/MM/yyyy HH:mm") },
        { key: "role", label: "Rôle", value: (e) => ROLES[e.role as keyof typeof ROLES].label },
        { key: "action", label: "Action", value: (e) => e.action },
        { key: "cible", label: "Objet", value: (e) => e.cible },
      ],
    }),
  ].filter((d) => !d.dir || isDirection(user.role))

  return (
    <>
      <PageHeader
        eyebrow="Données"
        title="Exports & rapports"
        description="Rapports professionnels en Excel, Word et PDF (indicateurs clés, graphiques en couleurs, tableaux mis en forme) et données brutes en CSV ou JSON — pour la Direction générale, les partenaires financiers et l’intégration aux outils existants de l’ONIP."
        actions={
          <Select value={camp} onValueChange={setCamp}>
            <SelectTrigger className="h-9 w-64 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les campagnes</SelectItem>
              {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} · {c.nom}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {datasets.map((d) => (
          <Panel key={d.id}>
            <div className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                <d.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading font-semibold">{d.label}</h3>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-mono text-[11px]">{num(d.rows.length)} lignes</span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{d.desc}</p>
                <div className="mt-4 grid grid-cols-5 gap-2">
                  {FORMAT_ORDER.map((id) => {
                    const { icon: Icon, color } = FORMAT_ICON[id]
                    return (
                      <button
                        key={id}
                        disabled={!d.rows.length}
                        title={FORMAT_INFO[id].hint}
                        onClick={() => run(d.rows as never[], d.columns, id, { name: d.id, title: d.label, subtitle: scopeLabel })}
                        className={cn("flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-all hover:-translate-y-0.5 hover:border-brand-azure/50 hover:bg-accent/40 disabled:opacity-40")}
                      >
                        <Icon className={cn("size-4", color)} />
                        {FORMAT_INFO[id].label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </>
  )
}
