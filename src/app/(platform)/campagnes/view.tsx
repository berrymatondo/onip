"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { motion } from "motion/react"
import { ArrowUpRight, CalendarRange, Flag, Home, Plus, Users, Wallet } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { can, useScope } from "@/lib/scope"
import { campagneMetrics } from "@/lib/metrics"
import { CAMPAGNE_STATUT, PROVINCES, SUPERVISEURS } from "@/lib/referentiels"
import { compactUsd, daysBetween, fmtDate, num, pct, usd } from "@/lib/format"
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
  const n = useOnip((s) => s.campagnes.length)
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ nom: "", province: "Kinshasa", niveau: "Commune" as Niveau, debut: "", fin: "", objectif: "20000", budget: "90000", superviseurId: "u-sup1", quartiers: "" })
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }))
  const submit = () => {
    const quartiers = f.quartiers.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
    if (!f.nom || !f.debut || !f.fin || quartiers.length === 0) {
      toast.error("Renseignez le nom, les dates et au moins une zone.")
      return
    }
    const code = `ADR-${f.province.slice(0, 2).toUpperCase()}-${String(n + 1).padStart(2, "0")}`
    const id = creer(
      {
        code, nom: f.nom, niveau: f.niveau, province: f.province, entite: `${f.niveau} de ${f.nom}`,
        debut: new Date(f.debut).toISOString(), fin: new Date(f.fin).toISOString(), objectifMenages: Number(f.objectif) || 0, budgetUSD: Number(f.budget) || 0, superviseurId: f.superviseurId,
      },
      quartiers
    )
    toast.success(`Campagne ${code} créée`, { description: `${quartiers.length} zone(s) en préparation` })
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nouvelle campagne d’adressage</DialogTitle>
          <DialogDescription>La campagne est créée au statut « Planifiée » ; chaque zone démarre « En préparation ».</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label>Entité (commune, ville…)</Label>
            <Input value={f.nom} onChange={(e) => set("nom")(e.target.value)} placeholder="ex. Kalamu" />
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label>Niveau</Label>
            <Select value={f.niveau} onValueChange={set("niveau")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Commune", "Ville", "Territoire", "Province"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label>Province</Label>
            <Select value={f.province} onValueChange={set("province")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROVINCES.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label>Superviseur</Label>
            <Select value={f.superviseurId} onValueChange={set("superviseurId")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(SUPERVISEURS).map(([id, nom]) => <SelectItem key={id} value={id}>{nom}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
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
            <Label>Budget (USD)</Label>
            <Input inputMode="numeric" value={f.budget} onChange={(e) => set("budget")(e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Zones (quartiers), séparées par des virgules</Label>
            <Textarea rows={3} value={f.quartiers} onChange={(e) => set("quartiers")(e.target.value)} placeholder="Matonge, Yolo-Nord, Yolo-Sud, Immo-Congo…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button onClick={submit}>Créer la campagne</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function View() {
  const { user, campagnes, zones, agents, paiements } = useScope()
  const [filtre, setFiltre] = useState<CampagneStatut | "all">("all")
  const list = campagnes.filter((c) => filtre === "all" || c.statut === filtre)
  const rows = list.map((c) => ({ c, m: campagneMetrics(c, zones, agents, paiements) }))

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title="Campagnes d’adressage"
        description="Chaque campagne couvre une entité (commune, ville, province) découpée en zones suivies selon leur état d’avancement."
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
            <div className="font-heading text-base font-bold">{compactUsd(m.pay.paye)}</div>
            <div className="text-muted-foreground">{m.pay.reste ? `${usd(m.pay.reste)} à payer` : "à jour"}</div>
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
