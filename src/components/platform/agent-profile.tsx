"use client"

import Link from "next/link"
import { useState } from "react"
import { AlertCircle, ArrowLeft, CalendarDays, CircleDollarSign, FileCheck2, Flag, GraduationCap, Hourglass, MapPin, Phone, Smartphone, Tablet, UserRound } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { payTotals } from "@/lib/metrics"
import { CATEGORIES, FONCTIONS, MODE_LABEL, SUPERVISEURS } from "@/lib/referentiels"
import { cdf, fmtDate, fromNow, num, usd } from "@/lib/format"
import type { Paiement } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AgentBadge, Empty, ExportMenu, Kpi, PaiementBadge, Panel } from "./bits"
import { GeoZoneMap } from "./geo-map"
import { ZoneStatutSelect } from "./zone-statut-select"

export function AgentProfile({ agentId, back = true }: { agentId: string; back?: boolean }) {
  const { user, agents, campagnes, groupes, zones } = useScope()
  const allPay = useOnip((s) => s.paiements)
  const lots = useOnip((s) => s.lots)
  const categories = useOnip((s) => s.categories)
  const setStatut = useOnip((s) => s.setAgentStatut)
  const signaler = useOnip((s) => s.signalerAnomalie)
  const [anomalie, setAnomalie] = useState<Paiement | null>(null)
  const [texte, setTexte] = useState("")
  const a = agents.find((x) => x.id === agentId)
  if (!a) return <Empty icon={UserRound} title="Agent introuvable" text="Cette fiche n’existe pas ou n’est pas dans votre périmètre." />

  const c = campagnes.find((x) => x.id === a.campagneId)!
  const g = groupes.find((x) => x.id === a.groupeId)
  const cat = categories.find((x) => x.id === a.categorieId) ?? CATEGORIES[0]
  const pays = allPay.filter((p) => p.agentId === a.id).sort((x, y) => Number(y.semaine.slice(1)) - Number(x.semaine.slice(1)))
  const t = payTotals(pays)
  const isMe = user.agentId === a.id
  const carte = zones.filter((z) => z.campagneId === a.campagneId)
  const sesZones = new Set(carte.filter((z) => z.groupeId === a.groupeId).map((z) => z.id))
  const manage = can(user, "gererAgents") && !isMe
  const editZones = can(user, "modifierZone")

  return (
    <>
      {back && (
        <Link href="/agents" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Agents
        </Link>
      )}
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-brand-deep p-6 text-white">
        <div className="absolute inset-0 bg-contours opacity-80" />
        <div className="absolute -top-20 -right-10 size-72 rounded-full bg-brand-azure/30 blur-3xl" />
        <div className="flag-stripe absolute inset-x-0 bottom-0 h-1" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-white/10 font-heading text-2xl font-bold ring-1 ring-white/20 backdrop-blur">
            {a.prenom[0]}
            {a.nom[0]}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-white/60">{a.matricule}</span>
              <AgentBadge s={a.statut} />
            </div>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">{agentName(a)}</h1>
            <p className="text-sm text-white/70">
              {FONCTIONS[a.fonction].label} · {g?.nom} · {c.code} — {c.nom}
            </p>
          </div>
          {manage && (
            <div className="flex gap-2">
              {a.statut === "actif" ? (
                <Button variant="outline" className="rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => { setStatut(a.id, "suspendu"); toast("Agent suspendu") }}>
                  Suspendre
                </Button>
              ) : (
                <Button className="rounded-xl bg-brand-gold text-brand-deep hover:bg-brand-gold/90" onClick={() => { setStatut(a.id, "actif"); toast.success("Agent réactivé") }}>
                  Réactiver
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={FileCheck2} label="Fiches validées" value={a.fiches} format={num} hint={a.joursPrestes ? `${(a.fiches / a.joursPrestes).toFixed(1).replace(".", ",")} fiches / jour` : "—"} accent="bg-brand-navy" />
        <Kpi icon={CalendarDays} label="Jours prestés" value={a.joursPrestes} hint={`Recruté le ${fmtDate(a.recruteLe)}`} accent="bg-brand-azure" />
        <Kpi icon={CircleDollarSign} label="Total perçu" value={t.paye} format={(n) => usd(n, true)} hint={cdf(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="Reste à payer" value={t.reste} format={(n) => usd(n, true)} hint={t.nEchec ? `${t.nEchec} paiement(s) en échec` : "En cours de validation"} accent="bg-amber-500" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Fiche de l’agent">
          <dl className="space-y-3 text-sm">
            <Info icon={UserRound} label="Sexe" value={a.sexe === "F" ? "Féminin" : "Masculin"} />
            <Info icon={GraduationCap} label="Niveau d’études" value={a.niveauEtude} />
            <Info icon={MapPin} label="Commune de résidence" value={a.commune} />
            <Info icon={Flag} label="Superviseur" value={SUPERVISEURS[g?.superviseurId ?? c.superviseurId]} />
            <Info icon={Tablet} label="Tablette" value={<span className="font-mono">{a.tablette}</span>} />
            <Info icon={CalendarDays} label="Dernière synchronisation" value={fromNow(a.derniereSync)} />
          </dl>
        </Panel>
        <Panel title="Paiement">
          <dl className="space-y-3 text-sm">
            <Info icon={Smartphone} label="Opérateur" value={a.operateur} />
            <Info icon={Phone} label="Numéro mobile money" value={<span className="font-mono">{a.telephone}</span>} />
          </dl>
          <div className="mt-4 rounded-xl border bg-muted/30 p-3 text-xs">
            <div className="font-mono text-[10px] text-muted-foreground">{cat.code}</div>
            <div className="font-semibold">{cat.libelle}</div>
            <div className="mt-1 font-heading text-xl font-bold">
              {usd(cat.montantUSD, true)} <span className="text-xs font-normal text-muted-foreground">{MODE_LABEL[cat.mode]}</span>
            </div>
            <p className="mt-1 text-muted-foreground">+ prime de performance et forfait communication selon barème.</p>
          </div>
        </Panel>
        <Panel title="Équipe" subtitle={g?.nom}>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {agents
              .filter((x) => x.groupeId === a.groupeId && x.id !== a.id)
              .map((x) => (
                <div key={x.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-muted">
                  {user.role === "agent" ? <span>{agentName(x)}</span> : <Link href={`/agents/${x.id}`} className="hover:text-brand-azure">{agentName(x)}</Link>}
                  <span className="text-muted-foreground">{x.id === g?.chefId ? "Chef d’équipe" : FONCTIONS[x.fonction].short}</span>
                </div>
              ))}
          </div>
        </Panel>
      </div>

      {carte.length > 0 && (
        <Panel
          className="mt-6"
          title="Cartographie des zones d’affectation"
          subtitle={`${g?.nom ?? "Équipe"} · ${sesZones.size} zone(s) sur ${carte.length} — ${c.entite}`}
        >
          {sesZones.size ? (
            <>
              <GeoZoneMap
                zones={carte}
                highlight={sesZones}
                highlightLabel={isMe ? "votre équipe" : g?.nom}
                renderActions={editZones ? (z) => <ZoneStatutSelect zone={z} /> : undefined}
              />
            </>
          ) : (
            <Empty icon={MapPin} title="Aucune zone affectée" text="L’équipe de cet agent n’a pas encore de zone attribuée." />
          )}
        </Panel>
      )}

      <Panel
        className="mt-6"
        title="Historique des paiements"
        subtitle="Versements hebdomadaires : jours prestés, fiches, base, prime, forfait et retenues"
        actions={
          <ExportMenu
            size="sm"
            name={`paiements-${a.matricule}`}
            title={`Relevé de paiements — ${agentName(a)}`}
            subtitle={`${a.matricule} · ${FONCTIONS[a.fonction].label} · ${c.code}`}
            rows={pays}
            columns={[
              { key: "semaine", label: "Semaine", value: (p) => p.semaine },
              { key: "periode", label: "Période", value: (p) => lots.find((l) => l.id === p.lotId)?.periode },
              { key: "jours", label: "Jours", value: (p) => p.jours },
              { key: "fiches", label: "Fiches", value: (p) => p.fiches },
              { key: "base", label: "Base (USD)", value: (p) => p.base },
              { key: "prime", label: "Prime (USD)", value: (p) => p.prime },
              { key: "forfait", label: "Forfait (USD)", value: (p) => p.forfait },
              { key: "retenue", label: "Retenue (USD)", value: (p) => p.retenue },
              { key: "net", label: "Net (USD)", value: (p) => p.net },
              { key: "statut", label: "Statut", value: (p) => p.statut },
              { key: "reference", label: "Référence opérateur", value: (p) => p.reference ?? p.motifEchec ?? "" },
            ]}
          />
        }
      >
        {pays.length === 0 ? (
          <Empty icon={CircleDollarSign} title="Aucun paiement" text="Le premier versement intervient après la première semaine de terrain." />
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Semaine</th>
                  <th className="pb-2 text-right font-medium">Jours</th>
                  <th className="pb-2 text-right font-medium">Fiches</th>
                  <th className="pb-2 text-right font-medium">Base</th>
                  <th className="pb-2 text-right font-medium">Prime</th>
                  <th className="pb-2 text-right font-medium">Forfait</th>
                  <th className="pb-2 text-right font-medium">Retenue</th>
                  <th className="pb-2 text-right font-medium">Net</th>
                  <th className="pb-2 pl-4 font-medium">Statut</th>
                  <th className="px-5 pb-2 font-medium">Référence</th>
                </tr>
              </thead>
              <tbody>
                {pays.map((p) => (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-2.5">
                      <span className="font-mono text-xs font-semibold">{p.semaine}</span>
                      <span className="block text-[10px] text-muted-foreground">{lots.find((l) => l.id === p.lotId)?.periode}</span>
                    </td>
                    <td className="text-right font-mono text-xs">{p.jours}</td>
                    <td className="text-right font-mono text-xs">{p.fiches}</td>
                    <td className="text-right font-mono text-xs">{usd(p.base, true)}</td>
                    <td className="text-right font-mono text-xs">{p.prime ? usd(p.prime, true) : "—"}</td>
                    <td className="text-right font-mono text-xs">{p.forfait ? usd(p.forfait, true) : "—"}</td>
                    <td className="text-right font-mono text-xs text-brand-red">{p.retenue ? `−${usd(p.retenue, true)}` : "—"}</td>
                    <td className="text-right font-mono text-sm font-semibold">{usd(p.net, true)}</td>
                    <td className="pl-4"><PaiementBadge s={p.statut} /></td>
                    <td className="px-5 text-xs">
                      {p.reference ? (
                        <span className="font-mono text-[11px]">{p.reference}</span>
                      ) : p.motifEchec ? (
                        <span className="text-brand-red">{p.motifEchec}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                      {isMe && (
                        <button className="ml-2 text-[11px] text-brand-azure hover:underline" onClick={() => setAnomalie(p)}>
                          Signaler
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={!!anomalie} onOpenChange={(o) => !o && setAnomalie(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertCircle className="size-4 text-amber-500" /> Signaler une anomalie</DialogTitle>
            <DialogDescription>Paiement {anomalie?.semaine} · {anomalie && usd(anomalie.net, true)}. Votre superviseur et le DGA seront notifiés.</DialogDescription>
          </DialogHeader>
          <Textarea rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="ex. Montant reçu inférieur, 6 jours prestés au lieu de 5…" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnomalie(null)}>Annuler</Button>
            <Button
              disabled={!texte.trim()}
              onClick={() => {
                signaler(anomalie!.id, texte.trim())
                toast.success("Anomalie transmise", { description: "Votre superviseur a été notifié." })
                setTexte("")
                setAnomalie(null)
              }}
            >
              Envoyer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Info({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="ml-auto text-right font-medium">{value}</dd>
    </div>
  )
}
