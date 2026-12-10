"use client"

import { useState } from "react"
import { motion } from "motion/react"
import {
  ArrowRight, Banknote, Building2, Landmark, CheckCircle2, ClipboardList, Database, Fingerprint, KeyRound, LayoutDashboard, Map as MapIcon, RefreshCw, Satellite, ShieldCheck, Smartphone, Tablet, Users, Wifi,
} from "lucide-react"
import { toast } from "sonner"
import { useNow, useOnip } from "@/lib/store"
import { fromNow, num } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { PageHeader, Panel } from "@/components/platform/bits"

type Connecteur = { id: string; nom: string; detail: string; icon: React.ElementType; sens: "entrant" | "sortant"; protocole: string; volume: string; etat: "ok" | "partiel" | "prevu"; minutes: number }

const CONNECTEURS: Connecteur[] = [
  { id: "terrain", nom: "Application terrain ONIP", detail: "Fiche d’adressage et composition du ménage (développement interne)", icon: ClipboardList, sens: "entrant", protocole: "API REST · JSON", volume: "ménages, adresses, fiches", etat: "ok", minutes: 4 },
  { id: "carto", nom: "Repérage & cartographie", detail: "Découpage des zones, géoréférencement des adresses", icon: MapIcon, sens: "entrant", protocole: "GeoJSON · WFS", volume: "zones, polygones", etat: "partiel", minutes: 95 },
  { id: "rh", nom: "SI RH interne ONIP", detail: "Référentiel des agents (matricule, fonction, affectation)", icon: Users, sens: "entrant", protocole: "API REST · CSV planifié", volume: "fiches agents", etat: "ok", minutes: 38 },
  { id: "mdm", nom: "Parc de tablettes (partenaire)", detail: "État des terminaux, dernière synchronisation par agent", icon: Tablet, sens: "entrant", protocole: "Webhook MDM", volume: "terminaux", etat: "ok", minutes: 12 },
  { id: "fdsu", nom: "Connectivité FDSU", detail: "Couverture des zones non desservies (Fonds de Développement du Service Universel)", icon: Satellite, sens: "entrant", protocole: "Rapport de sites · API", volume: "sites connectés", etat: "prevu", minutes: 0 },
  { id: "banques", nom: "Banques partenaires", detail: "Virements de paie (Rawbank, Equity BCDC, TMB, Ecobank…) — DGA chargée des Finances", icon: Landmark, sens: "sortant", protocole: "Fichier de virements · SFTP", volume: "ordres de virement", etat: "ok", minutes: 64 },
  { id: "caisse", nom: "Caisses de campagne", detail: "Remises en espèces contre bordereau signé, rapprochées par la DGA chargée des Finances", icon: Banknote, sens: "entrant", protocole: "Saisie des bordereaux · CSV", volume: "bordereaux de caisse", etat: "partiel", minutes: 180 },
  { id: "momo", nom: "Agrégateur mobile money", detail: "M-Pesa · Orange Money · Airtel Money · Afrimoney", icon: Smartphone, sens: "sortant", protocole: "API de décaissement + accusés", volume: "ordres de paiement", etat: "ok", minutes: 22 },
]

const ETAT = {
  ok: { label: "Opérationnel", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500" },
  partiel: { label: "Synchronisation partielle", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300", dot: "bg-amber-500" },
  prevu: { label: "À raccorder", tone: "bg-slate-500/10 text-slate-600 dark:text-slate-300", dot: "bg-slate-400" },
}

export default function View() {
  const now = useNow()
  const log = useOnip((s) => s.log)
  const agents = useOnip((s) => s.agents.length)
  const zones = useOnip((s) => s.zones.length)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [last, setLast] = useState<Record<string, number>>({})

  const sync = (c: Connecteur) => {
    setSyncing(c.id)
    setTimeout(() => {
      setSyncing(null)
      setLast((l) => ({ ...l, [c.id]: Date.now() }))
      log(`Synchronisation manuelle : ${c.nom}`, c.id, ["dg", "dga", "dgaf"], "/interoperabilite")
      toast.success(`${c.nom} synchronisé`)
    }, 1400)
  }

  return (
    <>
      <PageHeader
        eyebrow="Données"
        title="Interopérabilité avec l’existant ONIP"
        description="Le tableau de bord ne remplace pas les outils de l’Office : il consolide leurs données pour la Direction générale, sans double saisie, et pilote la paie via les opérateurs mobile money, les banques partenaires et les caisses de campagne."
      />

      <Panel title="Architecture d’intégration" subtitle="Flux de données entre les systèmes de l’ONIP, la plateforme de pilotage et les opérateurs">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_auto_1.1fr_auto_1fr]">
          <div className="space-y-2">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Systèmes ONIP & partenaires</div>
            {CONNECTEURS.filter((c) => c.sens === "entrant").map((c, i) => (
              <motion.div key={c.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="flex items-center gap-3 rounded-xl border bg-card p-2.5 text-xs">
                <c.icon className="size-4 text-brand-azure" />
                <span className="font-medium">{c.nom}</span>
                <span className={cn("ml-auto size-2 rounded-full", ETAT[c.etat].dot)} />
              </motion.div>
            ))}
          </div>
          <ArrowRight className="mx-auto size-6 rotate-90 text-muted-foreground lg:rotate-0" />
          <div className="relative overflow-hidden rounded-2xl bg-brand-deep p-5 text-white">
            <div className="absolute inset-0 bg-contours opacity-80" />
            <div className="flag-stripe absolute inset-x-0 top-0 h-1" />
            <div className="relative">
              <LayoutDashboard className="size-6 text-sky-300" />
              <div className="mt-2 font-heading text-lg font-semibold">Plateforme de pilotage</div>
              <p className="text-xs text-white/60">Dashboard DG/DGA · RH · Payroll</p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {[
                  [Database, "Entrepôt consolidé"],
                  [Fingerprint, "Matricule unique"],
                  [ShieldCheck, "Journal d’audit"],
                  [KeyRound, "Habilitations par rôle"],
                ].map(([I, l]) => {
                  const Icon = I as React.ElementType
                  return (
                    <div key={l as string} className="flex items-center gap-1.5 rounded-lg bg-white/8 px-2 py-1.5">
                      <Icon className="size-3.5 text-brand-gold" /> {l as string}
                    </div>
                  )
                })}
              </div>
              <div className="mt-4 flex justify-between border-t border-white/10 pt-3 text-[11px] text-white/60">
                <span>{num(agents)} agents</span>
                <span>{num(zones)} zones</span>
                <span>5 formats d’export</span>
              </div>
            </div>
          </div>
          <ArrowRight className="mx-auto size-6 rotate-90 text-muted-foreground lg:rotate-0" />
          <div className="space-y-2">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Sorties</div>
            {[
              [Smartphone, "Opérateurs mobile money", "Ordres de paiement & accusés"],
              [Landmark, "Banques partenaires", "Fichiers de virements & relevés"],
              [Building2, "Comité directeur", "Rapports PDF / Excel"],
              [Database, "SI de l’ONIP", "Exports JSON / CSV, API"],
              [Wifi, "Agents terrain", "Relevés & notifications"],
            ].map(([I, t, d], i) => {
              const Icon = I as React.ElementType
              return (
                <motion.div key={t as string} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="rounded-xl border bg-card p-2.5 text-xs">
                  <div className="flex items-center gap-2 font-medium">
                    <Icon className="size-4 text-brand-azure" /> {t as string}
                  </div>
                  <div className="pl-6 text-muted-foreground">{d as string}</div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </Panel>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CONNECTEURS.map((c) => {
          const at = last[c.id] ?? (c.minutes ? now - c.minutes * 60000 : 0)
          return (
            <div key={c.id} className="card-elevated p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <c.icon className="size-5" />
                </span>
                <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", ETAT[c.etat].tone)}>
                  <span className={cn("size-1.5 rounded-full", ETAT[c.etat].dot)} />
                  {ETAT[c.etat].label}
                </span>
              </div>
              <h3 className="mt-3 font-heading font-semibold">{c.nom}</h3>
              <p className="text-xs text-muted-foreground">{c.detail}</p>
              <dl className="mt-4 space-y-1.5 border-t pt-3 text-xs">
                <div className="flex justify-between"><dt className="text-muted-foreground">Sens</dt><dd className="font-medium">{c.sens === "entrant" ? "Entrant → plateforme" : "Plateforme → sortant"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Protocole</dt><dd className="font-mono">{c.protocole}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Données</dt><dd>{c.volume}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Dernier échange</dt><dd>{at ? fromNow(at) : "—"}</dd></div>
              </dl>
              <Button variant="outline" size="sm" className="mt-4 w-full rounded-lg" disabled={c.etat === "prevu" || syncing === c.id} onClick={() => sync(c)}>
                <RefreshCw className={cn(syncing === c.id && "animate-spin")} /> {c.etat === "prevu" ? "Raccordement à planifier" : syncing === c.id ? "Synchronisation…" : "Synchroniser maintenant"}
              </Button>
            </div>
          )
        })}
      </div>

      <Panel className="mt-6" title="Principes d’intégration">
        <ul className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
          {[
            ["Aucune double saisie", "Les données terrain et RH restent saisies dans les outils de l’ONIP ; la plateforme les consolide."],
            ["Souveraineté des données", "L’ONIP reste propriétaire des données ; hébergement et clés sous son contrôle."],
            ["Identifiants stables", "Matricule agent, code campagne et code zone partagés entre tous les systèmes."],
            ["Formats ouverts", "API documentée, exports Excel, Word, PDF, CSV et JSON pour tous les jeux de données."],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-2.5 rounded-xl border p-3">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              <span>
                <span className="block font-medium">{t}</span>
                <span className="text-xs text-muted-foreground">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}
