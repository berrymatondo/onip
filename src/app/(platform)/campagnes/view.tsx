"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { motion } from "motion/react"
import { AlertTriangle, ArrowUpRight, CalendarRange, Flag, Home, Plus, Users, Wallet } from "lucide-react"
import { toast } from "sonner"
import { campagneActive, useOnip } from "@/lib/store"
import { COMMUNES_KINSHASA, communeRef } from "@/lib/kinshasa"
import { Checkbox } from "@/components/ui/checkbox"
import { can, useScope } from "@/lib/scope"
import { campagneMetrics } from "@/lib/metrics"
import { CAMPAGNE_STATUT, PROVINCES, SUPERVISEURS } from "@/lib/referentiels"
import { fmtCompact, daysBetween, fmtDate, num, pct, fmtMontant } from "@/lib/format"
import type { Campagne, CampagneStatut, Niveau } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { CampagneBadge, ExportMenu, Meter, PageHeader, ZoneStack } from "@/components/platform/bits"

function NewCampagne() {
  const creer = useOnip((s) => s.creerCampagne)
  const campagnes = useOnip((s) => s.campagnes)
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ nom: "", province: "Kinshasa", niveau: "Commune" as Niveau, commune: "", debut: "", fin: "", objectif: "20000", budgetQuartier: "9000", superviseurId: "u-sup1", quartiers: "" })
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [confirmeCloturee, setConfirmeCloturee] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }))
  const kin = f.province === "Kinshasa" && f.niveau === "Commune"
  const ref = communeRef(f.commune)
  const existantes = kin && f.commune ? campagnes.filter((c) => c.commune === f.commune || (c.province === "Kinshasa" && c.nom === f.commune)) : []
  const active = existantes.find(campagneActive)
  const cloturees = existantes.filter((c) => c.statut === "cloturee")
  const nom = kin ? f.commune : f.nom

  const chooseCommune = (v: string) => {
    setF((x) => ({ ...x, commune: v }))
    setSel(new Set(communeRef(v)?.quartiers ?? []))
    setConfirmeCloturee(false)
  }
  const submit = () => {
    const quartiers = kin ? [...sel] : f.quartiers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
    if (!nom || !f.debut || !f.fin || quartiers.length === 0) return toast.error("Renseignez l’entité, les dates et au moins un quartier.")
    if (f.debut > f.fin) return toast.error("La date de fin précède la date de début.")
    if (active) return toast.error(`Une campagne est déjà active à ${f.commune} (${active.code}).`)
    if (cloturees.length && !confirmeCloturee) return toast.error("Confirmez la création malgré la campagne clôturée sur cette commune.")
    const n = campagnes.filter((c) => c.province === f.province).length + 1
    const code = `ADR-${f.province.slice(0, 2).toUpperCase()}-${String(n).padStart(2, "0")}`
    const b = Number(f.budgetQuartier) || 0
    const id = creer(
      {
        code, nom, niveau: f.niveau, province: f.province, entite: `${f.niveau} de ${nom}`, commune: kin ? f.commune : undefined,
        debut: new Date(f.debut).toISOString(), fin: new Date(f.fin).toISOString(), objectifMenages: Number(f.objectif) || 0, superviseurId: f.superviseurId,
      },
      quartiers.map((q) => ({ nom: q, budgetUSD: b }))
    )
    toast.success(`Campagne ${code} créée`, { description: `${quartiers.length} quartier(s) en préparation · budget ${fmtMontant(b * quartiers.length)}` })
    setOpen(false)
    router.push(`/campagnes/${id}`)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 dark:bg-sky-400 dark:text-brand-deep">
          <Plus /> Nouvelle campagne
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nouvelle campagne d’adressage</DialogTitle>
          <DialogDescription>Une seule campagne active à la fois par commune. La campagne est créée « Planifiée » ; chaque quartier démarre « En préparation ».</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[65vh] grid-cols-2 gap-3 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label>Province</Label>
            <Select value={f.province} onValueChange={set("province")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{PROVINCES.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Niveau</Label>
            <Select value={f.niveau} onValueChange={set("niveau")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{["Commune", "Ville", "Territoire", "Province"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {kin ? (
            <div className="col-span-2 space-y-1.5">
              <Label>Commune (référentiel de Kinshasa)</Label>
              <Select value={f.commune} onValueChange={chooseCommune}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Choisir une commune" /></SelectTrigger>
                <SelectContent>
                  {COMMUNES_KINSHASA.map((c) => {
                    const occ = campagnes.find((k) => (k.commune === c.nom) && campagneActive(k))
                    return <SelectItem key={c.nom} value={c.nom}>{c.nom} · {c.district}{occ ? ` — ${occ.code} ${CAMPAGNE_STATUT[occ.statut].label.toLowerCase()}` : ""}</SelectItem>
                  })}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="col-span-2 space-y-1.5">
              <Label>Entité (ville, territoire…)</Label>
              <Input value={f.nom} onChange={(e) => set("nom")(e.target.value)} placeholder="ex. Matadi" />
            </div>
          )}
          {existantes.length > 0 && (
            <div className={cn("col-span-2 space-y-2 rounded-xl border p-3 text-xs", active ? "border-brand-red/40 bg-brand-red/5" : "border-amber-500/40 bg-amber-500/5")}>
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className={cn("size-3.5", active ? "text-brand-red" : "text-amber-600")} /> Campagne(s) existante(s) à {f.commune}
              </div>
              {existantes.map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: c.couleur }} />
                  <span className="font-mono">{c.code}</span> {c.nom} · {fmtDate(c.debut, "d MMM yyyy")} → {fmtDate(c.fin, "d MMM yyyy")}
                  <CampagneBadge s={c.statut} />
                </div>
              ))}
              {active ? (
                <p className="text-brand-red">Création impossible : {active.code} est {CAMPAGNE_STATUT[active.statut].label.toLowerCase()}. Clôturez-la avant d’en ouvrir une nouvelle.</p>
              ) : (
                <label className="flex items-start gap-2">
                  <Checkbox checked={confirmeCloturee} onCheckedChange={(v) => setConfirmeCloturee(!!v)} className="mt-0.5" />
                  Je confirme l’ouverture d’une nouvelle campagne sur une commune déjà couverte par une campagne clôturée (traitement à confirmer par la Direction).
                </label>
              )}
            </div>
          )}
          {kin && ref && (
            <div className="col-span-2 space-y-1.5">
              <Label className="flex justify-between">
                Quartiers couverts <span className="font-normal text-muted-foreground">{sel.size}/{ref.quartiers.length} · <button type="button" className="text-brand-azure hover:underline" onClick={() => setSel(sel.size === ref.quartiers.length ? new Set() : new Set(ref.quartiers))}>{sel.size === ref.quartiers.length ? "aucun" : "tous"}</button></span>
              </Label>
              <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-3">
                {ref.quartiers.map((q) => (
                  <label key={q} className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-muted">
                    <Checkbox checked={sel.has(q)} onCheckedChange={(v) => setSel((s) => { const n = new Set(s); if (v) n.add(q); else n.delete(q); return n })} />
                    {q}
                  </label>
                ))}
              </div>
            </div>
          )}
          {!kin && (
            <div className="col-span-2 space-y-1.5">
              <Label>Zones (quartiers), séparées par des virgules</Label>
              <Textarea rows={3} value={f.quartiers} onChange={(e) => set("quartiers")(e.target.value)} placeholder="Mvuzi, Nzanza, Matadi-Centre…" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Début</Label>
            <Input type="date" value={f.debut} onChange={(e) => set("debut")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Fin prévue</Label>
            <Input type="date" value={f.fin} onChange={(e) => set("fin")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Objectif (ménages)</Label>
            <Input inputMode="numeric" value={f.objectif} onChange={(e) => set("objectif")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Budget par quartier (USD, frais MM inclus)</Label>
            <Input inputMode="numeric" value={f.budgetQuartier} onChange={(e) => set("budgetQuartier")(e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Superviseur</Label>
            <Select value={f.superviseurId} onValueChange={set("superviseurId")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(SUPERVISEURS).map(([id, n]) => <SelectItem key={id} value={id}>{n}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <span className="mr-auto self-center text-xs text-muted-foreground">Budget total : <b className="font-mono text-foreground">{fmtMontant((Number(f.budgetQuartier) || 0) * (kin ? sel.size : f.quartiers.split(/[,\n]/).filter((x) => x.trim()).length))}</b></span>
          <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button onClick={submit} disabled={!!active || (cloturees.length > 0 && !confirmeCloturee)}>Créer la campagne</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function View() {
  const { user, campagnes, zones, agents, paiements, affectations } = useScope()
  const [filtre, setFiltre] = useState<CampagneStatut | "all">("all")
  const list = campagnes.filter((c) => filtre === "all" || c.statut === filtre)
  const rows = list.map((c) => ({ c, m: campagneMetrics(c, zones, agents, paiements, affectations) }))

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title="Campagnes d’adressage"
        description="Chaque campagne couvre une commune du référentiel (ou une ville, une province) découpée en quartiers suivis selon leur état d’avancement. Une seule campagne active à la fois par commune."
        actions={
          <>
            <ExportMenu
              name="campagnes"
              title="Campagnes d’adressage"
              rows={rows}
              columns={[
                { key: "code", label: "Code", value: (r) => r.c.code },
                { key: "nom", label: "Campagne", value: (r) => r.c.nom },
                { key: "province", label: "Province", value: (r) => r.c.province },
                { key: "statut", label: "Statut", value: (r) => CAMPAGNE_STATUT[r.c.statut].label },
                { key: "debut", label: "Début", value: (r) => fmtDate(r.c.debut, "dd/MM/yyyy") },
                { key: "fin", label: "Fin", value: (r) => fmtDate(r.c.fin, "dd/MM/yyyy") },
                { key: "zones", label: "Zones", value: (r) => r.m.counts.total },
                { key: "zones_preparation", label: "En préparation", value: (r) => r.m.counts.preparation },
                { key: "zones_en_cours", label: "En cours", value: (r) => r.m.counts.en_cours },
                { key: "zones_terminees", label: "Terminées", value: (r) => r.m.counts.terminee },
                { key: "menages", label: "Ménages recensés", value: (r) => r.m.menages },
                { key: "objectif", label: "Objectif ménages", value: (r) => r.m.objectif },
                { key: "agents", label: "Agents actifs", value: (r) => r.m.actifs },
                { key: "budget_usd", label: "Budget (USD)", value: (r) => r.c.budgetUSD },
                { key: "paye_usd", label: "Payé (USD)", value: (r) => Math.round(r.m.pay.paye * 100) / 100 },
                { key: "reste_usd", label: "Reste à payer (USD)", value: (r) => Math.round(r.m.pay.reste * 100) / 100 },
              ]}
            />
            {can(user, "creerCampagne") && <NewCampagne />}
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {(["all", "en_cours", "planifiee", "cloturee"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFiltre(s)}
            className={cn("rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors", filtre === s ? "border-transparent bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep" : "bg-card hover:bg-muted")}
          >
            {s === "all" ? "Toutes" : CAMPAGNE_STATUT[s].label} <span className="ml-1 font-mono opacity-70">{s === "all" ? campagnes.length : campagnes.filter((c) => c.statut === s).length}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map(({ c, m }, i) => (
          <CampagneCard key={c.id} c={c} m={m} i={i} />
        ))}
      </div>
    </>
  )
}

function CampagneCard({ c, m, i }: { c: Campagne; m: ReturnType<typeof campagneMetrics>; i: number }) {
  const total = Math.max(1, daysBetween(c.debut, c.fin))
  const elapsed = Math.min(1, Math.max(0, daysBetween(c.debut, new Date()) / total))
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <Link href={`/campagnes/${c.id}`} className="card-elevated group relative block overflow-hidden p-5 transition-all hover:-translate-y-1 hover:shadow-xl">
        <span className="absolute inset-x-0 top-0 h-1" style={{ background: c.couleur }} />
        <div className="absolute -top-16 -right-16 size-40 rounded-full opacity-10 blur-2xl transition-opacity group-hover:opacity-25" style={{ background: c.couleur }} />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold text-muted-foreground">{c.code}</div>
            <h3 className="mt-0.5 font-heading text-xl font-semibold group-hover:text-brand-azure">{c.nom}</h3>
            <div className="text-xs text-muted-foreground">
              {c.entite} · {c.province}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CampagneBadge s={c.statut} />
            <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>

        <div className="relative mt-5">
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="font-medium">Zones</span>
            <span className="text-muted-foreground">
              {m.counts.terminee}/{m.counts.total} terminées
            </span>
          </div>
          <ZoneStack zones={m.zones} height={8} showLegend />
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-2 border-t pt-4 text-xs">
          <div>
            <Home className="mb-1 size-3.5 text-muted-foreground" />
            <div className="font-heading text-base font-bold">{pct(m.couverture)}</div>
            <div className="text-muted-foreground">{num(m.menages)} ménages</div>
          </div>
          <div>
            <Users className="mb-1 size-3.5 text-muted-foreground" />
            <div className="font-heading text-base font-bold">{m.actifs}</div>
            <div className="text-muted-foreground">agents actifs</div>
          </div>
          <div>
            <Wallet className="mb-1 size-3.5 text-muted-foreground" />
            <div className="font-heading text-base font-bold">{fmtCompact(m.pay.paye)}</div>
            <div className="text-muted-foreground">{m.pay.reste ? `${fmtMontant(m.pay.reste)} à payer` : "à jour"}</div>
          </div>
        </div>

        <div className="relative mt-4 flex items-center gap-3 text-[11px] text-muted-foreground">
          <CalendarRange className="size-3.5 shrink-0" />
          <span className="whitespace-nowrap">{fmtDate(c.debut, "d MMM")} → {fmtDate(c.fin, "d MMM yyyy")}</span>
          <Meter value={elapsed} color={c.couleur} />
        </div>
        <div className="relative mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
          <Flag className="size-3.5" /> Superviseur : <span className="font-medium text-foreground">{SUPERVISEURS[c.superviseurId]}</span>
        </div>
      </Link>
    </motion.div>
  )
}
