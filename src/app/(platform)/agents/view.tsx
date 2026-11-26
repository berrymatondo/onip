"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { Plus, Search, UserCheck, UserRound, Users, WifiOff, Venus } from "lucide-react"
import { toast } from "sonner"
import { useNow, useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { isStale } from "@/lib/metrics"
import { AGENT_STATUT, CATEGORIES, FONCTIONS, OPERATEURS } from "@/lib/referentiels"
import { fmtDate, fromNow, num, pct } from "@/lib/format"
import type { AgentStatut, Fonction, Operateur } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { AgentBadge, Empty, ExportMenu, Kpi, PageHeader, Panel } from "@/components/platform/bits"

function NewAgent() {
  const { campagnes, groupes } = useScope()
  const ajouter = useOnip((s) => s.ajouterAgent)
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ouvertes = campagnes.filter((c) => c.statut !== "cloturee")
  const [f, setF] = useState({
    prenom: "", nom: "", postnom: "", sexe: "F" as "M" | "F", telephone: "+243 ", operateur: "M-Pesa" as Operateur, fonction: "recenseur" as Fonction,
    campagneId: ouvertes[0]?.id ?? "", groupeId: "", niveauEtude: "Graduat (Bac+3)", commune: "",
  })
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const gs = groupes.filter((g) => g.campagneId === f.campagneId)
  const submit = () => {
    if (!f.prenom || !f.nom || f.telephone.replace(/\D/g, "").length < 12) {
      toast.error("Prénom, nom et numéro mobile money (+243 …) sont obligatoires.")
      return
    }
    const id = ajouter({
      ...f,
      groupeId: f.groupeId || gs[0]?.id || "",
      categorieId: CATEGORIES.find((c) => c.fonction === f.fonction)!.id,
      statut: "actif",
      recruteLe: new Date().toISOString(),
      commune: f.commune || campagnes.find((c) => c.id === f.campagneId)?.nom || "",
    })
    toast.success("Agent enregistré", { description: `${f.prenom} ${f.nom} · ${FONCTIONS[f.fonction].label}` })
    setOpen(false)
    router.push(`/agents/${id}`)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 dark:bg-sky-400 dark:text-brand-deep">
          <Plus /> Nouvel agent
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Enregistrer un agent temporaire</DialogTitle>
          <DialogDescription>Fiche RH et coordonnées de paiement mobile money.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5"><Label>Prénom</Label><Input value={f.prenom} onChange={(e) => set("prenom")(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Nom</Label><Input value={f.nom} onChange={(e) => set("nom")(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Postnom</Label><Input value={f.postnom} onChange={(e) => set("postnom")(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Sexe</Label>
            <Select value={f.sexe} onValueChange={(v) => set("sexe")(v as "M" | "F")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="F">Femme</SelectItem><SelectItem value="M">Homme</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Téléphone</Label><Input value={f.telephone} onChange={(e) => set("telephone")(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Opérateur</Label>
            <Select value={f.operateur} onValueChange={(v) => set("operateur")(v as Operateur)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{OPERATEURS.map((o) => <SelectItem key={o.id} value={o.id}>{o.id}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Fonction</Label>
            <Select value={f.fonction} onValueChange={(v) => set("fonction")(v as Fonction)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(FONCTIONS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Campagne</Label>
            <Select value={f.campagneId} onValueChange={(v) => setF((x) => ({ ...x, campagneId: v, groupeId: "" }))}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{ouvertes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Équipe</Label>
            <Select value={f.groupeId || gs[0]?.id} onValueChange={(v) => set("groupeId")(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{gs.map((g) => <SelectItem key={g.id} value={g.id}>{g.nom}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button onClick={submit}>Enregistrer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function View() {
  const { user, agents, campagnes, groupes } = useScope()
  const sp = useSearchParams()
  const now = useNow()
  const [q, setQ] = useState("")
  const [camp, setCamp] = useState("all")
  const [fonction, setFonction] = useState<Fonction | "all">("all")
  const [statut, setStatut] = useState<AgentStatut | "all">("all")
  const [sync, setSync] = useState(sp.get("filtre") === "sync")
  const [limit, setLimit] = useState(50)
  const enCours = new Set(campagnes.filter((c) => c.statut === "en_cours").map((c) => c.id))

  const list = useMemo(() => {
    const s = q.toLowerCase()
    return agents
      .filter((a) => camp === "all" || a.campagneId === camp)
      .filter((a) => fonction === "all" || a.fonction === fonction)
      .filter((a) => statut === "all" || a.statut === statut)
      .filter((a) => !sync || (enCours.has(a.campagneId) && isStale(a, now)))
      .filter((a) => !s || `${agentName(a)} ${a.matricule} ${a.telephone}`.toLowerCase().includes(s))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, camp, fonction, statut, sync, q, now])

  const actifs = agents.filter((a) => a.statut === "actif")
  const femmes = agents.filter((a) => a.sexe === "F").length
  const stale = agents.filter((a) => enCours.has(a.campagneId) && isStale(a, now))
  const cname = (id: string) => campagnes.find((c) => c.id === id)

  return (
    <>
      <PageHeader
        eyebrow="Ressources humaines"
        title="Agents & personnel de terrain"
        description="Fiches des personnes temporaires recrutées pour les opérations d’adressage : affectation, équipement, productivité et coordonnées de paiement."
        actions={
          <>
            <ExportMenu
              name="agents"
              title="Registre des agents"
              rows={list}
              columns={[
                { key: "matricule", label: "Matricule", value: (a) => a.matricule },
                { key: "nom", label: "Nom", value: (a) => a.nom },
                { key: "postnom", label: "Postnom", value: (a) => a.postnom },
                { key: "prenom", label: "Prénom", value: (a) => a.prenom },
                { key: "sexe", label: "Sexe", value: (a) => a.sexe },
                { key: "fonction", label: "Fonction", value: (a) => FONCTIONS[a.fonction].label },
                { key: "campagne", label: "Campagne", value: (a) => cname(a.campagneId)?.code },
                { key: "equipe", label: "Équipe", value: (a) => groupes.find((g) => g.id === a.groupeId)?.nom },
                { key: "telephone", label: "Téléphone", value: (a) => a.telephone },
                { key: "operateur", label: "Opérateur mobile money", value: (a) => a.operateur },
                { key: "tablette", label: "Tablette", value: (a) => a.tablette },
                { key: "statut", label: "Statut", value: (a) => AGENT_STATUT[a.statut].label },
                { key: "recrute_le", label: "Recruté le", value: (a) => fmtDate(a.recruteLe, "dd/MM/yyyy") },
                { key: "fiches", label: "Fiches validées", value: (a) => a.fiches },
                { key: "jours", label: "Jours prestés", value: (a) => a.joursPrestes },
              ]}
            />
            {can(user, "gererAgents") && <NewAgent />}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Users} label="Personnes mobilisées" value={agents.length} hint={`${campagnes.length} campagne(s)`} accent="bg-brand-navy" />
        <Kpi icon={UserCheck} label="Agents actifs" value={actifs.length} hint={`${agents.filter((a) => a.statut === "suspendu").length} suspendu(s)`} accent="bg-emerald-600" />
        <Kpi icon={Venus} label="Taux de féminisation" value={agents.length ? femmes / agents.length : 0} format={(n) => pct(n)} hint={`${femmes} femmes`} accent="bg-pink-600" />
        <Kpi icon={WifiOff} label="Sans synchronisation > 24 h" value={stale.length} hint="Tablettes à contrôler" accent="bg-amber-500" />
      </div>

      <Panel>
        <div className="mb-4 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, matricule, téléphone…" className="h-9 rounded-xl pl-9" />
          </div>
          <Select value={camp} onValueChange={setCamp}>
            <SelectTrigger className="h-9 w-full rounded-xl lg:w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les campagnes</SelectItem>
              {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fonction} onValueChange={(v) => setFonction(v as Fonction | "all")}>
            <SelectTrigger className="h-9 w-full rounded-xl lg:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes fonctions</SelectItem>
              {Object.entries(FONCTIONS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statut} onValueChange={(v) => setStatut(v as AgentStatut | "all")}>
            <SelectTrigger className="h-9 w-full rounded-xl lg:w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous statuts</SelectItem>
              {Object.entries(AGENT_STATUT).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant={sync ? "default" : "outline"} className="h-9 rounded-xl" onClick={() => setSync((v) => !v)}>
            <WifiOff /> Non synchronisés
          </Button>
        </div>
        <div className="mb-2 text-xs text-muted-foreground">{num(list.length)} agent(s)</div>
        {list.length === 0 ? (
          <Empty icon={UserRound} title="Aucun agent" text="Aucun agent ne correspond à ces critères." />
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Agent</th>
                  <th className="pb-2 font-medium">Fonction</th>
                  <th className="pb-2 font-medium">Campagne · équipe</th>
                  <th className="pb-2 font-medium">Mobile money</th>
                  <th className="pb-2 text-right font-medium">Fiches</th>
                  <th className="pb-2 text-right font-medium">Jours</th>
                  <th className="pb-2 font-medium">Sync tablette</th>
                  <th className="px-5 pb-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((a) => {
                  const c = cname(a.campagneId)
                  const st = enCours.has(a.campagneId) && isStale(a, now)
                  return (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-2.5">
                        <Link href={`/agents/${a.id}`} className="group flex items-center gap-3">
                          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold", a.sexe === "F" ? "bg-pink-500/12 text-pink-700 dark:text-pink-300" : "bg-blue-500/12 text-blue-700 dark:text-blue-300")}>
                            {a.prenom[0]}
                            {a.nom[0]}
                          </span>
                          <span>
                            <span className="block font-medium group-hover:text-brand-azure">{agentName(a)}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">{a.matricule}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="text-xs">{FONCTIONS[a.fonction].label}</td>
                      <td className="text-xs">
                        <span className="flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ background: c?.couleur }} />
                          {c?.nom}
                        </span>
                        <span className="text-muted-foreground">{groupes.find((g) => g.id === a.groupeId)?.nom}</span>
                      </td>
                      <td className="text-xs">
                        <span className="block">{a.operateur}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">{a.telephone}</span>
                      </td>
                      <td className="text-right font-mono text-xs">{num(a.fiches)}</td>
                      <td className="text-right font-mono text-xs">{a.joursPrestes}</td>
                      <td className={cn("text-xs", st ? "font-medium text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>
                        {st && <WifiOff className="mr-1 inline size-3" />}
                        {fromNow(a.derniereSync)}
                      </td>
                      <td className="px-5"><AgentBadge s={a.statut} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.length > limit && (
          <div className="mt-4 text-center">
            <Button variant="outline" className="rounded-xl" onClick={() => setLimit((l) => l + 100)}>
              Afficher plus ({num(list.length - limit)} restants)
            </Button>
          </div>
        )}
      </Panel>
    </>
  )
}
