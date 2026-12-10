"use client"

import Link from "next/link"
import { useMemo, useRef, useState } from "react"
import { AlertTriangle, BookUser, Copy, FileDown, FileUp, Fingerprint, IdCard, Search, Smartphone, UserCheck, UserPlus, Users, XCircle } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { AFFECTATION_STATUT, FONCTIONS } from "@/lib/referentiels"
import { analyser, cleNom, lireFichier, modeleCsv, type Ligne } from "@/lib/import"
import { fmtDate, num, fmtMontant } from "@/lib/format"
import type { Affectation, Agent } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, ExportMenu, Kpi, PageHeader, Panel, Pill } from "@/components/platform/bits"
import { AffectationDialog } from "@/components/platform/affectation-dialog"

type Situation = "all" | "disponible" | "active" | "suspendue" | "homonymes" | "incomplet"

export default function View() {
  const { user } = useScope()
  const agents = useOnip((s) => s.agents)
  const affectations = useOnip((s) => s.affectations)
  const campagnes = useOnip((s) => s.campagnes)
  const zones = useOnip((s) => s.zones)
  const categories = useOnip((s) => s.categories)
  const [q, setQ] = useState("")
  const [sit, setSit] = useState<Situation>("all")
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [affOpen, setAffOpen] = useState(false)
  const [limit, setLimit] = useState(60)

  /** Affectation courante : active, sinon suspendue, sinon la plus récente. */
  const courante = useMemo(() => {
    const m = new Map<string, Affectation>()
    const rank = (x: Affectation) => (x.statut === "active" ? 2 : x.statut === "suspendue" ? 1 : 0)
    for (const x of affectations) {
      const cur = m.get(x.agentId)
      if (!cur || rank(x) > rank(cur) || (rank(x) === rank(cur) && x.debut > cur.debut)) m.set(x.agentId, x)
    }
    return m
  }, [affectations])
  const homonymes = useMemo(() => {
    const k = new Map<string, number>()
    agents.forEach((a) => k.set(cleNom(a), (k.get(cleNom(a)) ?? 0) + 1))
    return new Set(agents.filter((a) => (k.get(cleNom(a)) ?? 0) > 1).map((a) => a.id))
  }, [agents])
  const situation = (a: Agent) => {
    const x = courante.get(a.id)
    return x && x.statut !== "cloturee" ? x.statut : "disponible"
  }
  const incomplet = (a: Agent) => !a.nin && !a.pieceNumero

  const list = useMemo(() => {
    const s = q.toLowerCase().trim()
    return agents
      .filter((a) => sit === "all" || (sit === "homonymes" ? homonymes.has(a.id) : sit === "incomplet" ? incomplet(a) : situation(a) === sit))
      .filter((a) => !s || `${agentName(a)} ${a.id} ${a.identifiant} ${a.matricule} ${a.telephone} ${a.mobileMoney ?? ""} ${a.nin ?? ""} ${a.pieceNumero ?? ""}`.toLowerCase().includes(s))
      .sort((x, y) => cleNom(x).localeCompare(cleNom(y)) || x.identifiant.localeCompare(y.identifiant))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, q, sit, homonymes, courante])

  const dispo = agents.filter((a) => situation(a) === "disponible")
  const actifs = agents.filter((a) => situation(a) === "active")
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const pageIds = list.slice(0, limit).map((a) => a.id)
  const allSel = pageIds.length > 0 && pageIds.every((id) => sel.has(id))
  const affecter = can(user, "affecterAgents")
  const cat = (id: string) => categories.find((c) => c.id === id)

  return (
    <>
      <PageHeader
        eyebrow="Ressources humaines"
        title="Registre central des agents"
        description="Fichier unique des personnes recrutées, distinct des campagnes, alimenté par import Excel ou CSV du département chargé du recrutement. Chaque agent garde un identifiant permanent ; on l’affecte, le retire ou le réaffecte sans recréer sa fiche."
        actions={
          <>
            <ExportMenu
              name="registre-agents"
              title="Registre central des agents"
              rows={list}
              columns={[
                { key: "id", label: "Identifiant ONIP", value: (a) => a.id },
                { key: "identifiant", label: "Identifiant recrutement", value: (a) => a.identifiant },
                { key: "nom", label: "Nom", value: (a) => a.nom },
                { key: "postnom", label: "Postnom", value: (a) => a.postnom },
                { key: "prenom", label: "Prénom", value: (a) => a.prenom },
                { key: "sexe", label: "Sexe", value: (a) => a.sexe },
                { key: "telephone", label: "Téléphone", value: (a) => a.telephone },
                { key: "mobile_money", label: "Mobile money", value: (a) => a.mobileMoney ?? "" },
                { key: "piece", label: "Pièce d’identité", value: (a) => [a.pieceType, a.pieceNumero].filter(Boolean).join(" ") },
                { key: "nin", label: "NIN", value: (a) => a.nin ?? "" },
                { key: "fonction", label: "Fonction", value: (a) => FONCTIONS[a.fonction].label },
                { key: "bareme", label: "Barème", value: (a) => cat(a.categorieId)?.code },
                { key: "situation", label: "Situation", value: (a) => (situation(a) === "disponible" ? "Disponible" : AFFECTATION_STATUT[situation(a) as "active"].label) },
                { key: "campagne", label: "Campagne", value: (a) => campagnes.find((c) => c.id === courante.get(a.id)?.campagneId)?.code ?? "" },
              ]}
            />
            <Button variant="outline" size="lg" className="rounded-xl" onClick={modeleCsv}>
              <FileDown /> Modèle d’import
            </Button>
            {can(user, "importerRegistre") && <ImportDialog />}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={BookUser} label="Agents au registre" value={agents.length} hint={`${agents.filter((a) => a.source === "import").length} issus d’un import`} accent="bg-brand-navy" />
        <Kpi icon={UserCheck} label="Affectation active" value={actifs.length} hint={`${agents.filter((a) => situation(a) === "suspendue").length} suspendue(s)`} accent="bg-emerald-600" />
        <Kpi icon={Users} label="Disponibles" value={dispo.length} hint="Sans affectation en cours" accent="bg-brand-azure" />
        <Kpi icon={Copy} label="Homonymes" value={homonymes.size} hint={`${agents.filter(incomplet).length} identification(s) à compléter`} accent="bg-amber-500" />
      </div>

      <Panel>
        <div className="mb-4 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, identifiant, téléphone, mobile money, NIN, pièce…" className="h-9 rounded-xl pl-9" />
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border bg-muted/40 p-1">
            {([["all", "Tous"], ["disponible", "Disponibles"], ["active", "Affectés"], ["suspendue", "Suspendus"], ["homonymes", "Homonymes"], ["incomplet", "À compléter"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setSit(k)} className={cn("rounded-lg px-3 py-1 text-xs font-medium", sit === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {sel.size > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-brand-azure/30 bg-brand-azure/5 px-3 py-2 text-xs">
            <b>{sel.size} agent(s) sélectionné(s)</b>
            {affecter ? (
              <Button size="sm" className="rounded-lg" onClick={() => setAffOpen(true)}>
                <UserPlus /> Affecter à une campagne
              </Button>
            ) : (
              <span className="text-muted-foreground">Affectation réservée au DGA Technique et aux superviseurs.</span>
            )}
            <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setSel(new Set())}>Effacer la sélection</button>
          </div>
        )}

        <div className="mb-2 text-xs text-muted-foreground">{num(list.length)} agent(s)</div>
        {list.length === 0 ? (
          <Empty icon={BookUser} title="Aucun agent" text="Aucune fiche ne correspond à ces critères." />
        ) : (
          <div className="-mx-4 sm:-mx-5 overflow-x-auto">
            <table className="mh-3 mh-4 mh-5 w-full text-sm md:min-w-[1080px]">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="w-10 px-5 pb-2">
                    <Checkbox checked={allSel} onCheckedChange={(v) => setSel((s) => { const n = new Set(s); pageIds.forEach((id) => (v ? n.add(id) : n.delete(id))); return n })} aria-label="Tout sélectionner" />
                  </th>
                  <th className="pb-2 font-medium">Agent · identifiants</th>
                  <th className="pb-2 font-medium">Identification</th>
                  <th className="pb-2 font-medium">Fonction · barème</th>
                  <th className="pb-2 font-medium">Affectation</th>
                  <th className="px-5 pb-2 font-medium">Situation</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((a) => {
                  const x = courante.get(a.id)
                  const c = campagnes.find((k) => k.id === x?.campagneId)
                  const z = zones.find((k) => k.id === x?.zoneId)
                  const st = situation(a)
                  const k = cat(a.categorieId)
                  return (
                    <tr key={a.id} className={cn("border-b last:border-0 hover:bg-muted/40", sel.has(a.id) && "bg-accent/40")}>
                      <td className="px-5"><Checkbox checked={sel.has(a.id)} onCheckedChange={() => toggle(a.id)} aria-label={`Sélectionner ${agentName(a)}`} /></td>
                      <td className="py-2.5">
                        <Link href={`/agents/${a.id}`} className="group flex items-center gap-3">
                          {a.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.photo} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                          ) : (
                            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold", a.sexe === "F" ? "bg-pink-500/12 text-pink-700 dark:text-pink-300" : "bg-blue-500/12 text-blue-700 dark:text-blue-300")}>{a.prenom[0]}{a.nom[0]}</span>
                          )}
                          <span>
                            <span className="flex items-center gap-1.5 font-medium group-hover:text-brand-azure">
                              {agentName(a)}
                              {homonymes.has(a.id) && <Pill tone="bg-amber-500/12 text-amber-800 dark:text-amber-300" className="px-1.5 text-[10px]">homonyme</Pill>}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">{a.id} · recr. {a.identifiant}</span>
                            <span className="block text-[11px] text-muted-foreground md:hidden">{FONCTIONS[a.fonction].label} · {x && c ? `${c.code} · ${z?.nom ?? ""}` : "jamais affecté"}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="text-[11px]">
                        <span className="flex items-center gap-1"><Smartphone className="size-3 text-muted-foreground" /> <span className="font-mono">{a.mobileMoney ?? "—"}</span></span>
                        <span className="flex items-center gap-1"><IdCard className="size-3 text-muted-foreground" /> {a.pieceNumero ? `${a.pieceType} ${a.pieceNumero}` : <span className="text-amber-700 dark:text-amber-300">pièce à saisir</span>}</span>
                        <span className="flex items-center gap-1"><Fingerprint className="size-3 text-muted-foreground" /> {a.nin ?? <span className="text-muted-foreground">NIN non attribué</span>}</span>
                      </td>
                      <td className="text-xs">
                        {FONCTIONS[a.fonction].label}
                        <span className="block text-[11px] text-muted-foreground">{k ? `${k.code} · ${fmtMontant(k.montantUSD)}/jour` : "—"}</span>
                      </td>
                      <td className="text-xs">
                        {x && c ? (
                          <>
                            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: c.couleur }} />{c.code} · {z?.nom}</span>
                            <span className="text-[11px] text-muted-foreground">{fmtDate(x.debut, "dd/MM/yy")} → {fmtDate(x.closLe && x.statut !== "active" ? x.closLe : x.fin, "dd/MM/yy")}</span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Jamais affecté</span>
                        )}
                      </td>
                      <td className="px-5">
                        {st === "disponible" ? <Pill tone="bg-sky-500/12 text-sky-700 dark:text-sky-300">Disponible</Pill> : <Pill tone={AFFECTATION_STATUT[st].tone}>{AFFECTATION_STATUT[st].label}</Pill>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.length > limit && (
          <div className="mt-4 text-center">
            <Button variant="outline" className="rounded-xl" onClick={() => setLimit((l) => l + 100)}>Afficher plus ({num(list.length - limit)} restants)</Button>
          </div>
        )}
        <p className="mt-4 rounded-xl border border-dashed p-3 text-[11px] text-muted-foreground">
          <b className="text-foreground">Homonymes</b> — l’identifiant fourni par le recrutement avant import distingue chaque personne ; il est complété par le numéro mobile money, la pièce d’identité, la photo et, dès attribution, le NIN.
          L’usage et l’unicité du numéro mobile money restent à valider : un doublon est signalé à l’import sans être bloquant.
        </p>
      </Panel>

      <AffectationDialog key={[...sel].join(",") + affOpen} agentIds={[...sel]} open={affOpen} onOpenChange={setAffOpen} onDone={() => setSel(new Set())} />
    </>
  )
}

function ImportDialog() {
  const agents = useOnip((s) => s.agents)
  const importer = useOnip((s) => s.importerAgents)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [fichier, setFichier] = useState("")
  const [lignes, setLignes] = useState<Ligne[] | null>(null)
  const [manque, setManque] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const lire = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      const rows = await lireFichier(f)
      const r = analyser(rows, agents)
      setFichier(f.name)
      setLignes(r.lignes)
      setManque(r.colonnesManquantes)
    } catch (e) {
      toast.error("Lecture impossible", { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }
  const valides = lignes?.filter((l) => l.row) ?? []
  const erreurs = lignes?.filter((l) => l.erreurs.length) ?? []
  const alertes = lignes?.filter((l) => l.avertissements.length) ?? []
  const close = () => { setOpen(false); setLignes(null); setManque([]) }

  return (
    <>
      <Button size="lg" className="rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 dark:bg-sky-400 dark:text-brand-deep" onClick={() => setOpen(true)}>
        <FileUp /> Importer (Excel / CSV)
      </Button>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Importer le fichier du recrutement</DialogTitle>
            <DialogDescription>
              Fichier .xlsx ou .csv (séparateur ; ou ,). Colonnes obligatoires : identifiant, nom, prénom, sexe, téléphone. Un identifiant déjà connu met à jour la fiche existante sans la dupliquer.
            </DialogDescription>
          </DialogHeader>
          <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="hidden" onChange={(e) => lire(e.target.files?.[0])} />
          {!lignes && !manque.length ? (
            <button
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); lire(e.dataTransfer.files?.[0]) }}
              className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed p-10 text-sm text-muted-foreground transition-colors hover:border-brand-azure/50 hover:bg-muted/40"
            >
              <FileUp className="size-7" />
              {busy ? "Lecture du fichier…" : "Déposez le fichier ici ou cliquez pour le choisir"}
              <span className="text-[11px]">Lecture locale : le fichier n’est envoyé nulle part.</span>
            </button>
          ) : manque.length ? (
            <div className="flex gap-2 rounded-xl border border-brand-red/30 bg-brand-red/5 p-3 text-sm">
              <XCircle className="size-4 shrink-0 text-brand-red" /> Colonnes obligatoires introuvables : {manque.join(", ")}. Utilisez le modèle d’import.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border p-3"><div className="font-heading text-xl font-bold text-emerald-600">{valides.length}</div>ligne(s) valide(s)</div>
                <div className="rounded-xl border p-3"><div className="font-heading text-xl font-bold text-amber-600">{alertes.length}</div>avertissement(s)</div>
                <div className="rounded-xl border p-3"><div className="font-heading text-xl font-bold text-brand-red">{erreurs.length}</div>ligne(s) rejetée(s)</div>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-xl border">
                <table className="mh-2 w-full text-xs">
                  <thead className="sticky top-0 bg-card">
                    <tr className="border-b text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2">Ligne</th><th className="py-2">Identifiant</th><th className="py-2">Agent</th><th className="px-3 py-2">Contrôles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignes!.map((l) => (
                      <tr key={l.n} className={cn("border-b last:border-0", l.erreurs.length && "bg-brand-red/5")}>
                        <td className="px-3 py-1.5 font-mono">{l.n}</td>
                        <td className="font-mono">{l.row?.identifiant ?? "—"}</td>
                        <td>{l.row ? `${l.row.prenom} ${l.row.nom} ${l.row.postnom}` : "—"}{l.existant && <span className="ml-1 text-[10px] text-muted-foreground">(mise à jour {l.existant})</span>}</td>
                        <td className="px-3 py-1.5">
                          {l.erreurs.map((e) => <span key={e} className="block text-brand-red">✕ {e}</span>)}
                          {l.avertissements.map((e) => <span key={e} className="block text-amber-700 dark:text-amber-300"><AlertTriangle className="mr-1 inline size-3" />{e}</span>)}
                          {!l.erreurs.length && !l.avertissements.length && <span className="text-emerald-600">✓ conforme</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <DialogFooter>
            {(lignes || manque.length > 0) && <Button variant="outline" onClick={() => { setLignes(null); setManque([]); input.current?.click() }}>Autre fichier</Button>}
            <Button
              disabled={!valides.length}
              onClick={() => {
                const r = importer(valides.map((l) => l.row!), fichier)
                toast.success(`Import de ${fichier} terminé`, { description: `${r.ajoutes} agent(s) ajouté(s), ${r.maj} mis à jour${erreurs.length ? `, ${erreurs.length} ligne(s) rejetée(s)` : ""}.` })
                close()
              }}
            >
              Intégrer {valides.length} ligne(s) au registre
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
