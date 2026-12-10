"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, Coins, Lock, RefreshCcw, Settings, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { useCurrentUser, useOnip } from "@/lib/store"
import { can, isDirection } from "@/lib/scope"
import { ROLES, USERS } from "@/lib/referentiels"
import { DEVISES, type Devise } from "@/lib/devise"
import { fmtDate, fromNow, num } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Empty, PageHeader, Panel } from "@/components/platform/bits"

/** Bornes de saisie : protègent d’une faute de frappe (un zéro de trop ou de moins). */
const TAUX_MIN = 500
const TAUX_MAX = 20000
/** Au-delà de cet écart, une confirmation explicite est demandée. */
const ECART_ALERTE = 0.1

export default function View() {
  const user = useCurrentUser()
  const taux = useOnip((s) => s.tauxCDF)
  const devise = useOnip((s) => s.devise)
  const setDevise = useOnip((s) => s.setDevise)
  const setTaux = useOnip((s) => s.setTaux)
  const audit = useOnip((s) => s.audit)
  const editable = can(user, "modifierTaux")
  const [saisie, setSaisie] = useState("")
  const [motif, setMotif] = useState("")
  const [confirmer, setConfirmer] = useState(false)

  const historique = useMemo(() => audit.filter((a) => a.categorie === "parametres" && a.cible === "taux-cdf"), [audit])
  const dernier = historique[0]
  const nom = (id: string) => USERS.find((u) => u.id === id)?.nom ?? id

  const valeur = Number(saisie.replace(/\s/g, "").replace(",", "."))
  const valide = Number.isFinite(valeur) && valeur >= TAUX_MIN && valeur <= TAUX_MAX
  const ecart = valide ? (valeur - taux) / taux : 0
  const erreur = !saisie ? null : !valide ? `Saisissez un taux entre ${num(TAUX_MIN)} et ${num(TAUX_MAX)} CDF pour 1 USD.` : valeur === taux ? "Ce taux est déjà en vigueur." : !motif.trim() ? "Indiquez le motif du changement (il est inscrit au journal d’audit)." : null

  const enregistrer = () => {
    if (erreur || !valide) return
    if (Math.abs(ecart) > ECART_ALERTE && !confirmer) {
      setConfirmer(true)
      return
    }
    setTaux(Math.round(valeur * 100) / 100, motif.trim())
    toast.success("Taux de change mis à jour", { description: `1 USD = ${valeur.toLocaleString("fr-FR")} CDF · inscrit au journal d’audit` })
    setSaisie("")
    setMotif("")
    setConfirmer(false)
  }

  if (!isDirection(user.role))
    return <Empty icon={Lock} title="Accès réservé" text="Les paramètres sont réservés à la Direction générale." />

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Paramètres"
        description="Réglages communs à toute la plateforme. Le taux de change CDF/USD est fixé par la DGA chargée des Finances ; chaque modification est tracée dans le journal d’audit."
        actions={
          <Button asChild variant="outline" size="lg" className="rounded-xl">
            <Link href="/audit"><ShieldCheck /> Journal d’audit</Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Taux de change CDF/USD" subtitle="Utilisé pour tous les montants affichés en francs congolais (les montants sont enregistrés en dollars)">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-2xl bg-muted/40 p-4">
            <div>
              <div className="text-xs text-muted-foreground">Taux en vigueur</div>
              <div className="font-heading text-3xl font-bold tabular-nums">
                1 USD = {taux.toLocaleString("fr-FR")} <span className="text-lg">CDF</span>
              </div>
            </div>
            <div className="text-xs text-muted-foreground">
              {dernier ? (
                <>Fixé {fromNow(dernier.at)} par <b className="text-foreground">{nom(dernier.acteurId)}</b>{dernier.motif && <> — « {dernier.motif} »</>}</>
              ) : (
                "Taux initial de démonstration"
              )}
              <div className="mt-0.5">Exemple : 100 $US = {(100 * taux).toLocaleString("fr-FR")} CDF</div>
            </div>
          </div>

          {editable ? (
            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                enregistrer()
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="taux">Nouveau taux (CDF pour 1 USD)</Label>
                  <Input
                    id="taux"
                    inputMode="decimal"
                    placeholder={String(taux)}
                    value={saisie}
                    onChange={(e) => {
                      setSaisie(e.target.value)
                      setConfirmer(false)
                    }}
                    className="h-10 font-mono text-base"
                  />
                  {valide && valeur !== taux && (
                    <p className={cn("text-xs", Math.abs(ecart) > ECART_ALERTE ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>
                      {ecart > 0 ? "+" : ""}
                      {(ecart * 100).toFixed(1).replace(".", ",")} % par rapport au taux en vigueur · 100 $US = {(100 * valeur).toLocaleString("fr-FR")} CDF
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="motif">Motif du changement</Label>
                  <Textarea id="motif" rows={2} className="field-sizing-fixed" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. taux indicatif de la Banque centrale du Congo du jour" />
                </div>
              </div>
              {erreur && <p className="text-xs text-brand-red">{erreur}</p>}
              {confirmer && !erreur && (
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  L’écart dépasse {ECART_ALERTE * 100} %. Vérifiez le taux saisi, puis confirmez : tous les montants en francs congolais seront recalculés.
                </p>
              )}
              <Button type="submit" disabled={!saisie || !!erreur} className="rounded-xl">
                <RefreshCcw /> {confirmer ? "Confirmer le nouveau taux" : "Enregistrer le taux"}
              </Button>
            </form>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
              <Lock className="size-3.5 shrink-0" /> Lecture seule : seule la {ROLES.dgaf.label} peut modifier le taux de change.
            </p>
          )}
        </Panel>

        <Panel className="xl:col-span-2" title="Devise d’affichage" subtitle="Préférence de cet appareil : s’applique à toutes les pages, tableaux et graphiques">
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(DEVISES) as Devise[]).map((d) => (
              <button
                key={d}
                onClick={() => {
                  setDevise(d)
                  toast(`Montants affichés en ${DEVISES[d].label.toLowerCase()}`)
                }}
                className={cn("rounded-2xl border p-4 text-left transition-colors", devise === d ? "border-brand-azure bg-brand-azure/8 ring-1 ring-brand-azure" : "hover:bg-muted/60")}
                aria-pressed={devise === d}
              >
                <Coins className={cn("size-5", devise === d ? "text-brand-azure" : "text-muted-foreground")} />
                <div className="mt-2 font-heading text-lg font-bold">{d}</div>
                <div className="text-xs text-muted-foreground">{DEVISES[d].label}</div>
              </button>
            ))}
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
            <li>• Le sélecteur de devise est aussi disponible dans l’en-tête de chaque page.</li>
            <li>• Barèmes, budgets et paiements restent enregistrés et saisis en dollars américains, devise de référence.</li>
            <li>• Les exports de données gardent les montants en USD (colonnes libellées « USD »).</li>
          </ul>
        </Panel>
      </div>

      <Panel className="mt-4" title="Historique du taux de change" subtitle="Extrait du journal d’audit">
        {historique.length === 0 ? (
          <Empty icon={Settings} title="Aucun changement" text="Le taux initial n’a pas encore été modifié." />
        ) : (
          <ul className="divide-y">
            {historique.map((h) => (
              <li key={h.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                <span className="shrink-0 text-xs text-muted-foreground sm:w-36">{fmtDate(h.at, "d MMM yyyy à HH:mm")}</span>
                <span className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="text-muted-foreground line-through">{h.avant}</span>
                  <ArrowRight className="size-3.5" />
                  <b>{h.apres}</b>
                </span>
                <span className="min-w-0 text-xs text-muted-foreground sm:flex-1">
                  {nom(h.acteurId)} · {ROLES[h.role].short}
                  {h.motif && <> — « {h.motif} »</>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
