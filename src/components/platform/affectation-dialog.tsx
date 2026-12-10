"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, CheckCircle2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { chevauche, useOnip } from "@/lib/store"
import { agentName, useScope } from "@/lib/scope"
import { CAMPAGNE_STATUT, FONCTIONS } from "@/lib/referentiels"
import { coutAffectation } from "@/lib/metrics"
import { fmtMontant } from "@/lib/format"
import type { Fonction } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const d10 = (s: string) => s.slice(0, 10)

/** Affectation (ou réaffectation) d’agents du registre à une campagne, avec contrôle des dates. */
export function AffectationDialog({ agentIds, open, onOpenChange, onDone }: { agentIds: string[]; open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const { campagnes, zones, groupes } = useScope()
  const all = useOnip((s) => s.agents)
  const affectations = useOnip((s) => s.affectations)
  const categories = useOnip((s) => s.categories)
  const toutes = useOnip((s) => s.campagnes)
  const affecter = useOnip((s) => s.affecterAgents)
  const ouvertes = campagnes.filter((c) => c.statut !== "cloturee")
  const [campagneId, setCampagneId] = useState(ouvertes[0]?.id ?? "")
  const c = campagnes.find((x) => x.id === campagneId)
  const cz = zones.filter((z) => z.campagneId === campagneId)
  const [zoneId, setZoneId] = useState("")
  const [groupeId, setGroupeId] = useState("")
  const [fonction, setFonction] = useState<Fonction | "garder">("garder")
  const [categorieId, setCategorieId] = useState("auto")
  const auj = new Date().toISOString()
  const [debut, setDebut] = useState(c ? d10(c.debut > auj ? c.debut : auj) : "")
  const [fin, setFin] = useState(c ? d10(c.fin) : "")
  const zone = cz.find((z) => z.id === zoneId) ?? cz[0]
  const cg = groupes.filter((g) => g.campagneId === campagneId)
  const gId = groupeId || zone?.groupeId || cg[0]?.id || ""

  const chooseCampagne = (id: string) => {
    const x = campagnes.find((k) => k.id === id)
    setCampagneId(id)
    setZoneId("")
    setGroupeId("")
    if (x) {
      setDebut(d10(x.debut > new Date().toISOString() ? x.debut : new Date().toISOString()))
      setFin(d10(x.fin))
    }
  }

  const agents = all.filter((a) => agentIds.includes(a.id))
  const periode = { debut: debut || "1970-01-01", fin: fin || "1970-01-01" }
  const controle = useMemo(
    () =>
      agents.map((a) => {
        const conflit = affectations.find((x) => x.agentId === a.id && x.statut === "active" && chevauche(x, periode))
        return { a, conflit, camp: conflit && toutes.find((k) => k.id === conflit.campagneId) }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agents, affectations, debut, fin]
  )
  const okCount = controle.filter((x) => !x.conflit && x.a.statut !== "sorti").length
  const datesOk = debut && fin && debut <= fin
  const journaliers = categories.filter((k) => k.mode === "journalier")
  const estimation = controle
    .filter((x) => !x.conflit)
    .reduce((s, { a }) => {
      const f = fonction === "garder" ? a.fonction : fonction
      const cat = categorieId !== "auto" ? categorieId : fonction === "garder" ? a.categorieId : categories.find((k) => k.fonction === f)?.id ?? a.categorieId
      return s + coutAffectation({ id: "", agentId: a.id, campagneId, zoneId: zone?.id ?? "", groupeId: gId, fonction: f, categorieId: cat, debut: periode.debut, fin: periode.fin, statut: "active" }, categories)
    }, 0)

  const submit = () => {
    if (!c || !zone || !datesOk) return
    const r = affecter(agentIds, {
      campagneId, zoneId: zone.id, groupeId: gId, fonction: fonction === "garder" ? undefined : fonction, categorieId: categorieId === "auto" ? undefined : categorieId,
      debut: new Date(debut).toISOString(), fin: new Date(`${fin}T18:00:00`).toISOString(),
    })
    if (r.ok.length) toast.success(`${r.ok.length} agent(s) affecté(s) à ${c.code} — ${zone.nom}`, { description: r.bloques.length ? `${r.bloques.length} affectation(s) refusée(s) : clôturer ou suspendre d’abord l’affectation active.` : undefined })
    else toast.error("Aucune affectation enregistrée", { description: r.bloques[0]?.raison })
    if (r.ok.length) {
      onOpenChange(false)
      onDone?.()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserPlus className="size-4" /> Affecter {agentIds.length > 1 ? `${agentIds.length} agents` : agentName(agents[0])}</DialogTitle>
          <DialogDescription>
            La fiche du registre est conservée : seule une affectation datée est créée. Un agent ne peut avoir qu’une affectation active sur une même période.
          </DialogDescription>
        </DialogHeader>
        {ouvertes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune campagne ouverte dans votre périmètre.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5 sm:col-span-1">
              <Label>Campagne</Label>
              <Select value={campagneId} onValueChange={chooseCampagne}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ouvertes.map((x) => <SelectItem key={x.id} value={x.id}>{x.code} · {x.nom} ({CAMPAGNE_STATUT[x.statut].label})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5 sm:col-span-1">
              <Label>Quartier</Label>
              <Select value={zone?.id ?? ""} onValueChange={(v) => { setZoneId(v); setGroupeId("") }}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Choisir un quartier" /></SelectTrigger>
                <SelectContent>{cz.map((z) => <SelectItem key={z.id} value={z.id}>{z.nom}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Équipe</Label>
              <Select value={gId} onValueChange={setGroupeId}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{cg.map((g) => <SelectItem key={g.id} value={g.id}>{g.nom}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Fonction</Label>
              <Select value={fonction} onValueChange={(v) => setFonction(v as Fonction | "garder")}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="garder">Fonction du registre</SelectItem>
                  {Object.entries(FONCTIONS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Barème de rémunération</Label>
              <Select value={categorieId} onValueChange={setCategorieId}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Selon la fonction</SelectItem>
                  {journaliers.map((k) => <SelectItem key={k.id} value={k.id}>{k.code} · {k.libelle} — {fmtMontant(k.montantUSD)}/jour</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5"><Label>Début</Label><Input type="date" value={debut} onChange={(e) => setDebut(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Fin</Label><Input type="date" value={fin} onChange={(e) => setFin(e.target.value)} /></div>
            </div>
            <div className="col-span-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border p-2">
              {controle.map(({ a, conflit, camp }) => (
                <div key={a.id} className="flex items-start gap-2 rounded-lg px-2 py-1 text-xs">
                  {conflit || a.statut === "sorti" ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-brand-red" /> : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />}
                  <span className="min-w-0">
                    <b className="font-medium">{agentName(a)}</b> <span className="font-mono text-[10px] text-muted-foreground">{a.id} · {a.identifiant}</span>
                    {conflit && (
                      <span className="block text-brand-red">
                        Affectation active sur {camp?.code ?? conflit.campagneId} du {new Date(conflit.debut).toLocaleDateString("fr-FR")} au {new Date(conflit.fin).toLocaleDateString("fr-FR")} : à clôturer ou suspendre avant réaffectation.
                      </span>
                    )}
                    {a.statut === "sorti" && <span className="block text-brand-red">Agent radié du registre.</span>}
                  </span>
                </div>
              ))}
            </div>
            <p className="col-span-2 text-xs text-muted-foreground">
              {okCount} affectation(s) possible(s) · coût prévisionnel estimé <b className="font-mono text-foreground">{fmtMontant(estimation)}</b> (barème journalier × durée)
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button disabled={!okCount || !zone || !datesOk} onClick={submit}>Affecter {okCount ? `(${okCount})` : ""}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
