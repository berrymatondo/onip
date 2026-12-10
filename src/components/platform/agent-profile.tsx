"use client"

import Link from "next/link"
import { useState } from "react"
import { AlertCircle, ArrowLeft, Banknote, CalendarDays, Camera, Fingerprint, IdCard, Landmark, Wallet, CircleDollarSign, FileCheck2, Flag, GraduationCap, Hourglass, MapPin, Phone, Smartphone, Tablet, UserRound, UserPlus, BadgeCheck } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, isDirection, useScope } from "@/lib/scope"
import { coutAffectation, dureeAffectation, payTotals } from "@/lib/metrics"
import { AFFECTATION_STATUT, CANAUX, canalDetail, CATEGORIES, FONCTIONS, MODE_LABEL, PAIEMENT_STATUT, SUPERVISEURS } from "@/lib/referentiels"
import { reduireImage } from "@/lib/offline"
import type { Affectation, PieceType } from "@/lib/types"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AffectationDialog } from "./affectation-dialog"
import { Pill } from "./bits"
import { fmtEquivalent, fmtDate, fromNow, num, fmtMontant } from "@/lib/format"
import type { Paiement } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AgentBadge, CanalTag, Empty, ExportMenu, Kpi, PaiementBadge, Panel } from "./bits"
import { GeoZoneMap } from "./geo-map"
import { ZoneStatutSelect } from "./zone-statut-select"

export function AgentProfile({ agentId, back = true }: { agentId: string; back?: boolean }) {
  const scope = useScope()
  const { user, groupes, zones } = scope
  const registre = useOnip((s) => s.agents)
  const toutesCampagnes = useOnip((s) => s.campagnes)
  const allAffs = useOnip((s) => s.affectations)
  const cloturer = useOnip((s) => s.cloturerAffectation)
  const setBareme = useOnip((s) => s.setAgentBareme)
  const setIdentite = useOnip((s) => s.setAgentIdentite)
  const [reaff, setReaff] = useState(false)
  const [ident, setIdent] = useState(false)
  // Direction et superviseurs consultent tout le registre (affectation d’agents disponibles).
  const agents = isDirection(user.role) || user.role === "superviseur" ? registre : scope.agents
  const campagnes = toutesCampagnes
  const allPay = useOnip((s) => s.paiements)
  const lots = useOnip((s) => s.lots)
  const categories = useOnip((s) => s.categories)
  const setStatut = useOnip((s) => s.setAgentStatut)
  const signaler = useOnip((s) => s.signalerAnomalie)
  const [anomalie, setAnomalie] = useState<Paiement | null>(null)
  const [texte, setTexte] = useState("")
  const a = agents.find((x) => x.id === agentId)
  if (!a) return <Empty icon={UserRound} title="Agent introuvable" text="Cette fiche n’existe pas ou n’est pas dans votre périmètre." />

  const c = campagnes.find((x) => x.id === a.campagneId)
  const affs = allAffs.filter((x) => x.agentId === a.id).sort((x, y) => y.debut.localeCompare(x.debut))
  const g = groupes.find((x) => x.id === a.groupeId)
  const cat = categories.find((x) => x.id === a.categorieId) ?? CATEGORIES[0]
  const pays = allPay.filter((p) => p.agentId === a.id).sort((x, y) => Number(y.semaine.slice(1)) - Number(x.semaine.slice(1)))
  const t = payTotals(pays)
  const isMe = user.agentId === a.id
  const carte = c ? zones.filter((z) => z.campagneId === a.campagneId) : []
  const sesZones = new Set(carte.filter((z) => z.groupeId === a.groupeId).map((z) => z.id))
  const manage = can(user, "gererAgents") && !isMe
  const editZones = can(user, "modifierZone")

  return (
    <>
      {back && (
        <Link href={c ? "/agents" : "/registre"} className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> {c ? "Agents" : "Registre"}
        </Link>
      )}
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-brand-deep p-6 text-white">
        <div className="absolute inset-0 bg-contours opacity-80" />
        <div className="absolute -top-20 -right-10 size-72 rounded-full bg-brand-azure/30 blur-3xl" />
        <div className="flag-stripe absolute inset-x-0 bottom-0 h-1" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          {a.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.photo} alt={`Photo de ${agentName(a)}`} className="size-20 shrink-0 rounded-2xl object-cover ring-1 ring-white/20" />
          ) : (
            <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-white/10 font-heading text-2xl font-bold ring-1 ring-white/20 backdrop-blur">
              {a.prenom[0]}
              {a.nom[0]}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-white/60">{a.id} · recr. {a.identifiant}</span>
              <AgentBadge s={a.statut} />
            </div>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">{agentName(a)}</h1>
            <p className="text-sm text-white/70">
              {FONCTIONS[a.fonction].label} · {c ? `${g?.nom} · ${c.code} — ${c.nom}` : "Disponible au registre — jamais affecté"}
            </p>
          </div>
          {manage && (
            <div className="flex flex-wrap gap-2">
              {can(user, "affecterAgents") && (
                <Button variant="outline" className="rounded-xl border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => setReaff(true)}>
                  <UserPlus /> {affs.some((x) => x.statut === "active") ? "Réaffecter" : "Affecter"}
                </Button>
              )}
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={FileCheck2} label="Fiches validées" value={a.fiches} format={num} hint={a.joursPrestes ? `${(a.fiches / a.joursPrestes).toFixed(1).replace(".", ",")} fiches / jour` : "—"} accent="bg-brand-navy" />
        <Kpi icon={CalendarDays} label="Jours prestés" value={a.joursPrestes} hint={`Au registre depuis le ${fmtDate(a.importLe ?? a.recruteLe)}`} accent="bg-brand-azure" />
        <Kpi icon={CircleDollarSign} label="Total perçu" value={t.paye} format={(n) => fmtMontant(n, true)} hint={fmtEquivalent(t.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="Reste à payer" value={t.reste} format={(n) => fmtMontant(n, true)} hint={t.nEchec ? `${t.nEchec} paiement(s) en échec` : "En cours de validation"} accent="bg-amber-500" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Fiche de l’agent">
          <dl className="space-y-3 text-sm">
            <Info icon={UserRound} label="Sexe" value={a.sexe === "F" ? "Féminin" : "Masculin"} />
            <Info icon={GraduationCap} label="Niveau d’études" value={a.niveauEtude} />
            <Info icon={MapPin} label="Commune de résidence" value={a.commune} />
            <Info icon={Flag} label="Superviseur" value={c ? SUPERVISEURS[g?.superviseurId ?? c.superviseurId] : "—"} />
            <Info icon={Tablet} label="Tablette" value={<span className="font-mono">{a.tablette}</span>} />
            <Info icon={CalendarDays} label="Dernière synchronisation" value={fromNow(a.derniereSync)} />
          </dl>
        </Panel>
        <Panel title="Paiement">
          <dl className="space-y-3 text-sm">
            <Info icon={Wallet} label="Mode de règlement" value={CANAUX[a.canal].label} />
            {a.canal === "banque" && <Info icon={Landmark} label="Banque · compte" value={canalDetail(a)} />}
            {a.canal === "especes" && <Info icon={Banknote} label="Retrait" value={`${canalDetail(a)} · contre bordereau signé`} />}
            <Info icon={Smartphone} label="Opérateur mobile" value={a.operateur} />
            <Info icon={Phone} label={a.canal === "mobile_money" ? "Numéro mobile money" : "Téléphone"} value={<span className="font-mono">{a.telephone}</span>} />
          </dl>
          <div className="mt-4 rounded-xl border bg-muted/30 p-3 text-xs">
            {can(user, "rattacherBareme") && !isMe && (
              <Select value={a.categorieId} onValueChange={(v) => { setBareme(a.id, v); toast.success("Barème rattaché à l’agent") }}>
                <SelectTrigger size="sm" className="mb-2 w-full bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>{categories.filter((k) => k.mode === "journalier").map((k) => <SelectItem key={k.id} value={k.id}>{k.code} · {k.libelle}</SelectItem>)}</SelectContent>
              </Select>
            )}
            <div className="font-mono text-[10px] text-muted-foreground">Barème rattaché · {cat.code}</div>
            <div className="font-semibold">{cat.libelle}</div>
            <div className="mt-1 font-heading text-xl font-bold">
              {fmtMontant(cat.montantUSD, true)} <span className="text-xs font-normal text-muted-foreground">{MODE_LABEL[cat.mode]}</span>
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

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="Identification"
          subtitle="Identifiant permanent, y compris en cas d’homonymie"
          actions={(can(user, "importerRegistre") || can(user, "gererAgents")) && !isMe ? <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setIdent(true)}>Compléter</Button> : undefined}
        >
          <dl className="space-y-3 text-sm">
            <Info icon={BadgeCheck} label="Identifiant ONIP (permanent)" value={<span className="font-mono">{a.id}</span>} />
            <Info icon={IdCard} label="Identifiant recrutement" value={<span className="font-mono">{a.identifiant}</span>} />
            <Info icon={Smartphone} label="Mobile money" value={<span className="font-mono">{a.mobileMoney ?? "—"}</span>} />
            <Info icon={IdCard} label="Pièce d’identité" value={a.pieceNumero ? `${a.pieceType} · ${a.pieceNumero}` : <span className="text-amber-700 dark:text-amber-300">à saisir</span>} />
            <Info icon={Fingerprint} label="NIN" value={a.nin ?? <span className="text-muted-foreground">non attribué</span>} />
            <Info icon={Camera} label="Photo" value={a.photo ? "Enregistrée" : <span className="text-muted-foreground">absente</span>} />
          </dl>
        </Panel>
        <Panel title="Affectations" subtitle="Historique daté — une seule affectation active à la fois" className="xl:col-span-2">
          {affs.length === 0 ? (
            <Empty icon={UserPlus} title="Aucune affectation" text="Sélectionnez cet agent dans le registre pour l’affecter à une campagne." />
          ) : (
            <div className="space-y-2">
              {affs.map((x) => <AffLigne key={x.id} x={x} manage={can(user, "affecterAgents") && !isMe} onClose={(st, motif) => { cloturer(x.id, st, motif); toast.success(st === "cloturee" ? "Affectation clôturée — l’agent peut être réaffecté" : "Affectation suspendue — l’agent peut être réaffecté") }} />)}
            </div>
          )}
        </Panel>
      </div>

      {carte.length > 0 && c && (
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
            subtitle={`${a.matricule} · ${FONCTIONS[a.fonction].label} · ${c?.code ?? "registre"}`}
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
              { key: "mode", label: "Mode de règlement", value: (p) => CANAUX[p.canal].label },
              { key: "statut", label: "Statut", value: (p) => PAIEMENT_STATUT[p.statut].label },
              { key: "reference", label: "Référence de règlement", value: (p) => p.reference ?? p.motifEchec ?? "" },
            ]}
          />
        }
      >
        {pays.length === 0 ? (
          <Empty icon={CircleDollarSign} title="Aucun paiement" text="Le premier versement intervient après la première semaine de terrain." />
        ) : (
          <div className="-mx-4 sm:-mx-5 overflow-x-auto">
            <table className="mh-2 mh-3 mh-4 mh-5 mh-6 mh-7 mh-9 mh-11 w-full text-sm md:min-w-[820px]">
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
                  <th className="pb-2 pl-4 font-medium">Mode</th>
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
                      <span className="block text-[10px] text-muted-foreground md:hidden">{p.jours} j · {p.fiches} fiches · {CANAUX[p.canal].short}</span>
                      {p.motifEchec && <span className="block text-[10px] text-brand-red md:hidden">{p.motifEchec}</span>}
                    </td>
                    <td className="text-right font-mono text-xs">{p.jours}</td>
                    <td className="text-right font-mono text-xs">{p.fiches}</td>
                    <td className="text-right font-mono text-xs">{fmtMontant(p.base, true)}</td>
                    <td className="text-right font-mono text-xs">{p.prime ? fmtMontant(p.prime, true) : "—"}</td>
                    <td className="text-right font-mono text-xs">{p.forfait ? fmtMontant(p.forfait, true) : "—"}</td>
                    <td className="text-right font-mono text-xs text-brand-red">{p.retenue ? `−${fmtMontant(p.retenue, true)}` : "—"}</td>
                    <td className="text-right font-mono text-sm font-semibold">{fmtMontant(p.net, true)}</td>
                    <td className="pl-4"><CanalTag x={p} /></td>
                    <td className="pl-4 max-md:pr-4">
                      <PaiementBadge s={p.statut} />
                      {isMe && (
                        <button className="mt-1 block text-[11px] text-brand-azure hover:underline md:hidden" onClick={() => setAnomalie(p)}>
                          Signaler
                        </button>
                      )}
                    </td>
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

      <AffectationDialog key={String(reaff)} agentIds={[a.id]} open={reaff} onOpenChange={setReaff} />
      {ident && <IdentiteDialog agentId={a.id} onClose={() => setIdent(false)} save={(p) => { setIdentite(a.id, p); toast.success("Identification mise à jour"); setIdent(false) }} />}

      <Dialog open={!!anomalie} onOpenChange={(o) => !o && setAnomalie(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertCircle className="size-4 text-amber-500" /> Signaler une anomalie</DialogTitle>
            <DialogDescription>Paiement {anomalie?.semaine} · {anomalie && fmtMontant(anomalie.net, true)}. Votre superviseur et la DGA chargée des Finances seront notifiés.</DialogDescription>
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

function AffLigne({ x, manage, onClose }: { x: Affectation; manage: boolean; onClose: (st: "cloturee" | "suspendue", motif?: string) => void }) {
  const campagnes = useOnip((s) => s.campagnes)
  const zones = useOnip((s) => s.zones)
  const groupes = useOnip((s) => s.groupes)
  const categories = useOnip((s) => s.categories)
  const [motif, setMotif] = useState("")
  const [mode, setMode] = useState<null | "cloturee" | "suspendue">(null)
  const c = campagnes.find((k) => k.id === x.campagneId)
  const cat = categories.find((k) => k.id === x.categorieId)
  return (
    <div className="rounded-xl border p-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="size-2 rounded-full" style={{ background: c?.couleur }} />
        <Link href={`/campagnes/${x.campagneId}`} className="font-semibold hover:text-brand-azure">{c?.code} — {c?.nom}</Link>
        <span className="text-muted-foreground">· {zones.find((z) => z.id === x.zoneId)?.nom} · {groupes.find((g) => g.id === x.groupeId)?.nom} · {FONCTIONS[x.fonction].short}</span>
        <Pill tone={AFFECTATION_STATUT[x.statut].tone} className="ml-auto">{AFFECTATION_STATUT[x.statut].label}</Pill>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
        <span>{fmtDate(x.debut)} → {fmtDate(x.fin)}{x.closLe && x.statut !== "active" ? ` (${x.statut === "cloturee" ? "clôturée" : "suspendue"} le ${fmtDate(x.closLe)})` : ""}</span>
        <span>{dureeAffectation(x)} jours × {cat ? fmtMontant(cat.montantUSD) : "—"} = <b className="font-mono text-foreground">{fmtMontant(coutAffectation(x, categories))}</b> prévus</span>
        {x.motif && <span>Motif : {x.motif}</span>}
      </div>
      {manage && x.statut === "active" && (
        mode ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <Input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder={mode === "cloturee" ? "Motif de clôture (fin de mission, retrait…)" : "Motif de suspension"} className="h-8 flex-1 text-xs" />
            <Button size="sm" variant={mode === "cloturee" ? "destructive" : "default"} onClick={() => onClose(mode, motif.trim() || undefined)}>Confirmer</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Annuler</Button>
          </div>
        ) : (
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs" onClick={() => setMode("suspendue")}>Suspendre</Button>
            <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs" onClick={() => setMode("cloturee")}>Clôturer / retirer</Button>
          </div>
        )
      )}
    </div>
  )
}

const PIECES: PieceType[] = ["Carte d’électeur", "Passeport", "Permis de conduire", "Carte de service"]

function IdentiteDialog({ agentId, onClose, save }: { agentId: string; onClose: () => void; save: (p: { mobileMoney?: string; pieceType?: PieceType; pieceNumero?: string; nin?: string; photo?: string }) => void }) {
  const a = useOnip((s) => s.agents.find((x) => x.id === agentId))!
  const agents = useOnip((s) => s.agents)
  const [f, setF] = useState({ mobileMoney: a.mobileMoney ?? "", pieceType: a.pieceType ?? PIECES[0], pieceNumero: a.pieceNumero ?? "", nin: a.nin ?? "", photo: a.photo })
  const mm = f.mobileMoney.replace(/\D/g, "").slice(-9)
  const doublon = mm.length === 9 ? agents.find((x) => x.id !== a.id && (x.mobileMoney ?? "").replace(/\D/g, "").slice(-9) === mm) : undefined
  const ninPris = f.nin ? agents.find((x) => x.id !== a.id && x.nin === f.nin.trim()) : undefined
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compléter l’identification</DialogTitle>
          <DialogDescription>{agentName(a)} · {a.id} (identifiant permanent) · recr. {a.identifiant}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Numéro mobile money</Label>
            <Input value={f.mobileMoney} onChange={(e) => setF({ ...f, mobileMoney: e.target.value })} placeholder="+243 81 234 5678" />
            {doublon && <p className="text-[11px] text-amber-700 dark:text-amber-300">Numéro déjà déclaré par {agentName(doublon)} ({doublon.id}) — unicité à valider.</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Pièce d’identité</Label>
            <Select value={f.pieceType} onValueChange={(v) => setF({ ...f, pieceType: v as PieceType })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{PIECES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>N° de pièce</Label><Input value={f.pieceNumero} onChange={(e) => setF({ ...f, pieceNumero: e.target.value })} /></div>
          <div className="col-span-2 space-y-1.5">
            <Label>NIN (dès attribution)</Label>
            <Input value={f.nin} onChange={(e) => setF({ ...f, nin: e.target.value })} placeholder="NIN-…" />
            {ninPris && <p className="text-[11px] text-brand-red">Ce NIN est déjà attribué à {agentName(ninPris)} ({ninPris.id}).</p>}
          </div>
          <div className="col-span-2 flex items-center gap-3">
            {f.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.photo} alt="" className="size-16 rounded-xl object-cover" />
            ) : (
              <span className="grid size-16 place-items-center rounded-xl border border-dashed text-muted-foreground"><Camera className="size-5" /></span>
            )}
            <label className="cursor-pointer text-xs font-medium text-brand-azure hover:underline">
              {f.photo ? "Remplacer la photo" : "Ajouter une photo"}
              <input type="file" accept="image/*" capture="user" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, photo: await reduireImage(file, 240, 0.75) }) }} />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button disabled={!!ninPris} onClick={() => save({ mobileMoney: f.mobileMoney.trim() || undefined, pieceType: f.pieceNumero ? f.pieceType : undefined, pieceNumero: f.pieceNumero.trim() || undefined, nin: f.nin.trim() || undefined, photo: f.photo })}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
