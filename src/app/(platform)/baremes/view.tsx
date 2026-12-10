"use client"

import { useState } from "react"
import { Calculator, Lock, Pencil, Scale } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { can, useScope } from "@/lib/scope"
import { FONCTIONS, MODE_LABEL } from "@/lib/referentiels"
import { fmtEquivalent, num, fmtMontant } from "@/lib/format"
import type { Fonction } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ExportMenu, PageHeader, Panel } from "@/components/platform/bits"

export default function View() {
  const { user, categories, agents } = useScope()
  const setBareme = useOnip((s) => s.setBareme)
  const [edit, setEdit] = useState<string | null>(null)
  const [val, setVal] = useState("")
  const editable = can(user, "modifierBaremes")

  const [sim, setSim] = useState({ fonction: "recenseur" as Fonction, jours: "6", fiches: "150" })
  const cat = categories.find((c) => c.fonction === sim.fonction)!
  const prime = categories.find((c) => c.mode === "par_fiche")!
  const forfait = categories.find((c) => c.mode === "forfait_hebdo")!
  const j = Math.max(0, Math.min(7, Number(sim.jours) || 0))
  const f = Math.max(0, Number(sim.fiches) || 0)
  const base = j * cat.montantUSD
  const p = sim.fonction === "recenseur" ? Math.max(0, f - j * 20) * prime.montantUSD : 0
  const fo = j >= 3 ? forfait.montantUSD : 0
  const net = base + p + fo

  // Masse hebdomadaire estimée (agents actifs des campagnes, 6 jours)
  const actifs = agents.filter((a) => a.statut === "actif")
  const masse = actifs.reduce((acc, a) => acc + 6 * (categories.find((c) => c.id === a.categorieId)?.montantUSD ?? 0) + forfait.montantUSD, 0)

  return (
    <>
      <PageHeader
        eyebrow="Paie"
        title="Catégories de paiement & barèmes"
        description="Types de rémunération appliqués au calcul automatique de la paie hebdomadaire des agents temporaires."
        actions={
          <ExportMenu
            name="baremes"
            title="Barèmes de rémunération"
            rows={categories}
            columns={[
              { key: "code", label: "Code", value: (c) => c.code },
              { key: "libelle", label: "Catégorie", value: (c) => c.libelle },
              { key: "fonction", label: "Fonction", value: (c) => (c.fonction === "toutes" ? "Toutes" : FONCTIONS[c.fonction].label) },
              { key: "mode", label: "Mode", value: (c) => MODE_LABEL[c.mode] },
              { key: "montant_usd", label: "Montant (USD)", value: (c) => c.montantUSD },
              { key: "description", label: "Règle", value: (c) => c.description },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-2">
          {categories.map((c) => {
            const n = c.fonction === "toutes" ? agents.length : agents.filter((a) => a.categorieId === c.id).length
            return (
              <div key={c.id} className="card-elevated relative overflow-hidden p-5">
                <span className="absolute inset-y-0 left-0 w-1 bg-brand-azure" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] font-semibold text-muted-foreground">{c.code}</div>
                    <h3 className="font-heading text-lg font-semibold">{c.libelle}</h3>
                  </div>
                  {editable ? (
                    <Button size="icon-sm" variant="ghost" aria-label="Modifier" onClick={() => { setEdit(c.id); setVal(String(c.montantUSD)) }}>
                      <Pencil />
                    </Button>
                  ) : (
                    <Lock className="size-4 text-muted-foreground" />
                  )}
                </div>
                {edit === c.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <Input autoFocus value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" className="h-9 w-28 font-mono" />
                    <span className="text-xs text-muted-foreground">$US {MODE_LABEL[c.mode]}</span>
                    <Button
                      size="sm"
                      className="ml-auto"
                      onClick={() => {
                        const v = Number(val.replace(",", "."))
                        if (!(v >= 0)) return toast.error("Montant invalide")
                        setBareme(c.id, v)
                        setEdit(null)
                        toast.success(`Barème ${c.code} mis à jour`, { description: "Applicable aux prochains lots de paie." })
                      }}
                    >
                      Enregistrer
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-heading text-3xl font-bold">{fmtMontant(c.montantUSD, c.montantUSD < 1)}</span>
                    <span className="text-xs text-muted-foreground">{MODE_LABEL[c.mode]}</span>
                  </div>
                )}
                <div className="text-[11px] text-muted-foreground">≈ {fmtEquivalent(c.montantUSD)}</div>
                <p className="mt-3 text-xs text-muted-foreground">{c.description}</p>
                <div className="mt-3 border-t pt-3 text-xs">
                  <span className="text-muted-foreground">Bénéficiaires : </span>
                  <b>{num(n)}</b> agent(s){c.fonction !== "toutes" && ` · ${FONCTIONS[c.fonction].label}`}
                </div>
              </div>
            )
          })}
        </div>

        <div className="space-y-4">
          <Panel title="Simulateur de paie" subtitle="Calcul hebdomadaire selon les barèmes en vigueur">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Fonction</Label>
                <Select value={sim.fonction} onValueChange={(v) => setSim((s) => ({ ...s, fonction: v as Fonction }))}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(FONCTIONS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Jours prestés</Label><Input inputMode="numeric" value={sim.jours} onChange={(e) => setSim((s) => ({ ...s, jours: e.target.value }))} /></div>
                <div className="space-y-1.5"><Label>Fiches validées</Label><Input inputMode="numeric" value={sim.fiches} onChange={(e) => setSim((s) => ({ ...s, fiches: e.target.value }))} /></div>
              </div>
            </div>
            <dl className="mt-5 space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Base ({j} j × {fmtMontant(cat.montantUSD)})</dt><dd className="font-mono">{fmtMontant(base, true)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Prime de performance</dt><dd className="font-mono">{fmtMontant(p, true)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Forfait communication</dt><dd className="font-mono">{fmtMontant(fo, true)}</dd></div>
              <div className="flex items-baseline justify-between border-t pt-2"><dt className="font-semibold">Net à payer</dt><dd className="font-heading text-2xl font-bold">{fmtMontant(net, true)}</dd></div>
              <div className="text-right text-[11px] text-muted-foreground">≈ {fmtEquivalent(net)}</div>
            </dl>
          </Panel>
          <Panel>
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-navy text-white"><Calculator className="size-4" /></span>
              <div>
                <div className="text-xs text-muted-foreground">Masse hebdomadaire estimée (6 jours)</div>
                <div className="font-heading text-xl font-bold">{fmtMontant(masse)}</div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">{num(actifs.length)} agents actifs, hors primes de performance. Toute modification de barème est tracée au journal et notifiée au DG.</p>
          </Panel>
          {!editable && (
            <div className="flex gap-2 rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
              <Scale className="size-4 shrink-0" /> Les barèmes sont administrés par la Direction générale adjointe.
            </div>
          )}
        </div>
      </div>
    </>
  )
}
