"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { motion } from "motion/react"
import {
  AlertTriangle, ArrowRight, BadgeCheck, CalendarDays, CircleDollarSign, Clock3, Flag, Home, Map as MapIcon, MapPin, Phone, RefreshCw,
  Smartphone, Tablet, Users, Wallet, WifiOff, FileCheck2, Hourglass, PiggyBank, ScanLine,
} from "lucide-react"
import { useNow, useOnip } from "@/lib/store"
import { agentName, isDirection, lotAttend, useScope } from "@/lib/scope"
import { budgetZones, campagneMetrics, isStale, payTotals, sumBy, zoneCounts } from "@/lib/metrics"
import { GeoZoneMap } from "@/components/platform/geo-map"
import { CANAUX, canalDetail, FONCTIONS, ROLES, SUPERVISEURS, ZONE_STATUT, ZONE_ORDER } from "@/lib/referentiels"
import { fmtEquivalent, fmtDate, fromNow, num, pct, fmtMontant } from "@/lib/format"
import type { Zone } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CampagneBadge, Kpi, LotBadge, Meter, PaiementBadge, Panel, ZoneBadge, ZoneStack } from "@/components/platform/bits"
import { ActivityChart, CanalBars, Donut, PayrollWeeksChart, ZoneMap } from "@/components/platform/charts"

function Hero({ title, children, cta }: { title: React.ReactNode; children: React.ReactNode; cta?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative mb-6 overflow-hidden rounded-3xl bg-brand-deep p-6 text-white md:p-8">
      <div className="absolute inset-0 bg-contours opacity-90" />
      <div className="absolute -top-24 -right-10 size-80 rounded-full bg-brand-azure/35 blur-3xl" />
      <div className="absolute -bottom-32 left-1/3 size-72 rounded-full bg-brand-gold/10 blur-3xl" />
      <div className="flag-stripe absolute inset-x-0 bottom-0 h-1" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-white/60">
            <CalendarDays className="size-3.5" />
            {fmtDate(new Date(), "EEEE d MMMM yyyy")}
          </div>
          <h1 className="text-2xl font-bold md:text-4xl">{title}</h1>
          <div className="mt-2 max-w-2xl text-sm text-white/70">{children}</div>
        </div>
        {cta && <div className="flex flex-wrap gap-2">{cta}</div>}
      </div>
    </motion.div>
  )
}

const hello = () => {
  const h = new Date().getHours()
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir"
}

function StaffDashboard() {
  const { user, campagnes, zones, agents, paiements, lots, activites, affectations, categories, formulaires } = useScope()
  const evenements = useOnip((s) => s.evenements)
  const showMap = useOnip((s) => s.showMap)
  const toggleMap = useOnip((s) => s.toggleMap)
  // Lien profond (ex. depuis le suivi budgétaire) : ?campagne=<id> filtre le tableau de bord, &zone=<id> met le quartier en évidence sur la carte.
  const sp = useSearchParams()
  const pCamp = sp.get("campagne")
  const pZone = sp.get("zone")
  const [zoneSel, setZoneSel] = useState<string | undefined>(() => (pZone && zones.some((z) => z.id === pZone) ? pZone : undefined))
  const now = useNow()
  const [sel, setSel] = useState<string>(() => (pCamp && campagnes.some((c) => c.id === pCamp) ? pCamp : "all"))
  useEffect(() => {
    if (pZone) document.getElementById("carte-zones")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [pZone])
  const cIds = useMemo(() => new Set(sel === "all" ? campagnes.map((c) => c.id) : [sel]), [sel, campagnes])
  const fz = zones.filter((z) => cIds.has(z.campagneId))
  const fa = agents.filter((a) => cIds.has(a.campagneId))
  const fp = paiements.filter((p) => cIds.has(p.campagneId))
  const fact = activites.filter((a) => cIds.has(a.campagneId))
  const fl = lots.filter((l) => cIds.has(l.campagneId))
  const counts = zoneCounts(fz)
  const pay = payTotals(fp)
  const menages = sumBy(fz, (z) => z.menagesRecenses)
  const objectif = sumBy(fz, (z) => z.objectifMenages)
  const actifs = fa.filter((a) => a.statut === "actif")
  const enCours = campagnes.filter((c) => cIds.has(c.id) && c.statut === "en_cours")
  const terrain = actifs.filter((a) => enCours.some((c) => c.id === a.campagneId))
  const stale = terrain.filter((a) => isStale(a, now))
  const pending = fl.filter((l) => lotAttend(user, l))
  const echecs = fp.filter((p) => p.statut === "echec")
  const isDir = isDirection(user.role)
  const budget = budgetZones(fz, affectations, paiements, categories)
  const aValider = formulaires.filter((f) => f.statut === "a_valider" && cIds.has(f.campagneId)).length
  const selCamp = sel === "all" ? undefined : campagnes.find((c) => c.id === sel)
  const mine = evenements.filter((e) => e.pour.includes(user.role) || e.acteurId === user.id).slice(0, 7)

  return (
    <>
      <Hero
        title={<>{hello()}, {user.nom.split(" ")[0]} {user.nom.split(" ").slice(-1)}</>}
        cta={
          <>
            <Button asChild size="lg" className="h-10 rounded-xl bg-brand-gold px-4 font-semibold text-brand-deep hover:bg-brand-gold/90">
              <Link href="/paie">
                <Wallet /> {pending.length ? `${pending.length} lot${pending.length > 1 ? "s" : ""} à traiter` : "Paie des agents"}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-10 rounded-xl border-white/20 bg-white/10 px-4 text-white hover:bg-white/20 hover:text-white">
              <Link href="/campagnes">Campagnes</Link>
            </Button>
          </>
        }
      >
        {ROLES[user.role].label} — {isDir ? "vue nationale de la campagne d’adressage." : user.role === "chef_equipe" ? "votre équipe sur le terrain." : `${campagnes.length} campagne(s) sous votre supervision.`}{" "}
        <span className="font-semibold text-sky-300">{counts.en_cours} zone{counts.en_cours > 1 ? "s" : ""} en cours</span>,{" "}
        {terrain.length} agents sur le terrain et <span className="font-semibold text-brand-gold">{fmtMontant(pay.reste)}</span> restant à payer.
      </Hero>

      {/* Vue par campagne */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[{ id: "all", label: isDir ? "Toutes les campagnes" : user.role === "chef_equipe" ? "Mon équipe" : "Mes campagnes", color: "var(--brand-navy)" }, ...campagnes.map((c) => ({ id: c.id, label: c.nom, color: c.couleur }))].map((c) => (
          <button
            key={c.id}
            onClick={() => {
              setSel(c.id)
              setZoneSel(undefined)
            }}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all",
              sel === c.id ? "border-transparent bg-brand-navy text-white shadow-md dark:bg-sky-400 dark:text-brand-deep" : "bg-card hover:border-brand-azure/40"
            )}
          >
            <span className="size-2 rounded-full" style={{ background: c.color }} />
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={MapIcon} label="Zones terminées" value={counts.terminee} hint={`sur ${counts.total} zones · ${counts.en_cours} en cours, ${counts.preparation} en préparation`} accent="bg-brand-navy" href="/zones" />
        <Kpi icon={Home} label="Ménages recensés" value={menages} hint={`${pct(objectif ? menages / objectif : 0)} de l’objectif (${num(objectif)})`} accent="bg-brand-azure" format={num} />
        <Kpi icon={Users} label="Agents sur le terrain" value={terrain.length} hint={stale.length ? `${stale.length} sans synchronisation > 24 h` : `${actifs.length} agents actifs au total`} accent="bg-cyan-600" href="/agents" />
        {user.role === "chef_equipe" ? (
          <Kpi icon={ScanLine} label="Fiches à valider" value={aValider} hint="Ménages recensés par l’équipe (saisie ou papier)" accent="bg-amber-500" href="/formulaires" />
        ) : (
          <Kpi icon={PiggyBank} label="Solde budgétaire" value={budget.solde} format={fmtMontant} hint={<>Budget {fmtMontant(budget.budget)} · payé {fmtMontant(budget.paye)} · prévu {fmtMontant(budget.prevision)}</>} accent="bg-emerald-600" href="/budget" />
        )}
      </div>

      <div id="carte-zones" className="mt-6 scroll-mt-20">
      <Panel
        title={selCamp ? `Carte des zones · ${selCamp.code} — ${selCamp.nom}` : "Carte des zones"}
        subtitle={selCamp ? "Carte et indicateurs filtrés sur la campagne sélectionnée" : "Toutes les zones du périmètre — sélectionnez une campagne ci-dessus pour filtrer la carte et les indicateurs"}
        actions={
          <div className="no-print flex rounded-lg border bg-muted/40 p-0.5 text-xs" role="group" aria-label="Type de carte">
            {[[true, "Carte réelle"], [false, "Schéma"]].map(([v, l]) => (
              <button key={String(v)} type="button" aria-pressed={showMap === v} onClick={() => showMap !== v && toggleMap()} className={cn("rounded-md px-2.5 py-1 font-medium", showMap === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {l as string}
              </button>
            ))}
          </div>
        }
      >
        {fz.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune zone dans ce périmètre.</p>
        ) : showMap ? (
          <GeoZoneMap key={sel} zones={fz} selected={zoneSel} onSelect={(z) => setZoneSel(z?.id)} className="h-[380px]" />
        ) : selCamp || new Set(fz.map((z) => z.campagneId)).size === 1 ? (
          <ZoneMap zones={fz} onSelect={(z) => setZoneSel(z.id)} selected={zoneSel} />
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Mode économe : sélectionnez une campagne pour afficher son schéma de zones.</p>
        )}
      </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Activité d’adressage" subtitle="Ménages recensés par jour (fiches synchronisées depuis les tablettes)" className="xl:col-span-2">
          <ActivityChart activites={fact} />
        </Panel>
        <Panel title="Statut des zones" subtitle="État d’avancement de chaque zone">
          <div className="flex items-end gap-2">
            <span className="font-heading text-5xl font-bold tracking-tighter text-brand-navy dark:text-sky-300">{counts.total ? Math.round((counts.terminee / counts.total) * 100) : 0}</span>
            <span className="mb-1.5 text-sm text-muted-foreground">% des zones terminées</span>
          </div>
          <div className="mt-4">
            <ZoneStack zones={fz} height={14} />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {ZONE_ORDER.map((s) => (
              <Link key={s} href={`/zones?statut=${s}`} className="rounded-xl border bg-muted/30 p-3 transition-colors hover:bg-muted">
                <span className="mb-2 block h-1 w-6 rounded-full" style={{ background: ZONE_STATUT[s].color }} />
                <div className="font-heading text-2xl font-bold tabular-nums">{counts[s]}</div>
                <div className="text-[11px] leading-tight text-muted-foreground">{ZONE_STATUT[s].label}</div>
              </Link>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {fz
              .filter((z) => z.statut === "en_cours")
              .sort((a, b) => b.menagesRecenses / b.objectifMenages - a.menagesRecenses / a.objectifMenages)
              .slice(0, 4)
              .map((z) => (
                <ZoneLine key={z.id} z={z} label={campagnes.find((c) => c.id === z.campagneId)?.nom} />
              ))}
          </div>
        </Panel>
      </div>

      <Panel
        className="mt-6"
        title="Avancement par campagne"
        subtitle="Pilotage campagne par campagne : zones, couverture des ménages, effectifs et paie"
        actions={
          <Button asChild variant="ghost" size="sm" className="rounded-lg text-brand-azure">
            <Link href="/campagnes">
              Toutes <ArrowRight />
            </Link>
          </Button>
        }
      >
        <div className="-mx-4 sm:-mx-5 overflow-x-auto">
          <table className="mh-2 mh-3 mh-4 mh-5 mh-6 w-full text-sm md:min-w-[920px]">
            <thead>
              <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-5 pb-2 font-medium">Campagne</th>
                <th className="pb-2 font-medium">Statut</th>
                <th className="w-52 pb-2 font-medium">Zones</th>
                <th className="pb-2 font-medium">Couverture ménages</th>
                <th className="pb-2 text-right font-medium">Agents</th>
                <th className="pb-2 text-right font-medium">Payé</th>
                <th className="px-5 pb-2 text-right font-medium">Reste à payer</th>
              </tr>
            </thead>
            <tbody>
              {campagnes
                .filter((c) => cIds.has(c.id))
                .map((c) => {
                  const m = campagneMetrics(c, zones, agents, paiements, affectations)
                  return (
                    <tr key={c.id} className="group border-b last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-3">
                        <Link href={`/campagnes/${c.id}`} className="flex items-center gap-3">
                          <span className="h-9 w-1 rounded-full" style={{ background: c.couleur }} />
                          <span>
                            <span className="block font-semibold group-hover:text-brand-azure">{c.nom}</span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {c.code} · {c.province}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
                              <CampagneBadge s={c.statut} />
                              <span className="text-[11px] text-muted-foreground">{m.counts.terminee}/{m.counts.total} zones · {pct(m.couverture)} ménages</span>
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <CampagneBadge s={c.statut} />
                      </td>
                      <td className="pr-6">
                        <ZoneStack zones={m.zones} />
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {m.counts.terminee}/{m.counts.total} terminées · {m.counts.en_cours} en cours
                        </div>
                      </td>
                      <td className="pr-6">
                        <div className="flex items-center gap-2">
                          <Meter value={m.couverture} className="w-24" />
                          <span className="font-mono text-xs font-semibold">{pct(m.couverture)}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {num(m.menages)} / {num(m.objectif)}
                        </div>
                      </td>
                      <td className="text-right font-mono">{m.actifs}</td>
                      <td className="text-right font-mono">{fmtMontant(m.pay.paye)}</td>
                      <td className="px-5 text-right font-mono font-semibold">{m.pay.reste ? <span className="text-amber-700 dark:text-amber-300">{fmtMontant(m.pay.reste)}</span> : <span className="text-muted-foreground">—</span>}</td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Paie hebdomadaire des agents" subtitle="Montants nets par semaine : payé et reste à payer" className="xl:col-span-2">
          <PayrollWeeksChart paiements={fp} />
        </Panel>
        <Panel title="Exécution des paiements" subtitle="Part de la masse salariale effectivement versée">
          <div className="flex items-center gap-5">
            <Donut value={pay.total ? pay.paye / pay.total : 0}>
              <div>
                <div className="font-heading text-2xl font-bold">{pct(pay.total ? pay.paye / pay.total : 0)}</div>
                <div className="text-[10px] text-muted-foreground">versé</div>
              </div>
            </Donut>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-muted-foreground">Masse totale</dt>
                <dd className="font-mono text-sm font-semibold">{fmtMontant(pay.total)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">En attente de validation</dt>
                <dd className="font-mono text-sm font-semibold">{fmtMontant(pay.attente)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">En échec ({pay.nEchec})</dt>
                <dd className="font-mono text-sm font-semibold text-brand-red">{fmtMontant(pay.echec)}</dd>
              </div>
            </dl>
          </div>
          <div className="mt-6 border-t pt-4">
            <div className="mb-3 text-xs font-semibold">Par mode de règlement</div>
            <CanalBars paiements={fp} />
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Actions en attente" subtitle="Lots de paie nécessitant votre décision">
          {pending.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              <BadgeCheck className="size-5 text-emerald-600" /> Aucun lot en attente de votre part.
            </div>
          ) : (
            <div className="space-y-2">
              {pending.map((l) => {
                const c = campagnes.find((x) => x.id === l.campagneId)!
                const total = sumBy(paiements.filter((p) => p.lotId === l.id), (p) => p.net)
                return (
                  <Link key={l.id} href={`/paie?lot=${l.id}`} className="flex items-center gap-3 rounded-xl border p-3 transition-colors hover:border-brand-azure/50 hover:bg-muted/40">
                    <span className="grid size-9 place-items-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      <Hourglass className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">
                        {c.nom} · {l.semaine}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{l.periode}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm font-semibold">{fmtMontant(total)}</div>
                      <LotBadge s={l.statut} />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Panel>
        <Panel title="Points de vigilance" subtitle="Alertes calculées en continu">
          <ul className="space-y-2.5 text-sm">
            <Alert icon={WifiOff} tone="amber" title={`${stale.length} agent(s) sans synchronisation > 24 h`} text="Tablettes à contrôler — zones peut-être hors couverture (cf. FDSU)." href="/agents?filtre=sync" />
            <Alert icon={AlertTriangle} tone="red" title={`${echecs.length} paiement(s) en échec`} text={`${fmtMontant(pay.echec)} à reprendre par la DGA chargée des Finances (opérateurs, banques ou caisse).`} href="/paie?statut=echec" />
            <Alert
              icon={Clock3}
              tone="blue"
              title={`${fz.filter((z) => z.statut === "en_cours" && z.menagesRecenses / z.objectifMenages < 0.35).length} zone(s) en cours sous 35 % de couverture`}
              text="Renforcer les équipes ou réaffecter des recenseurs."
              href="/zones?statut=en_cours"
            />
            <Alert icon={Flag} tone="violet" title={`${campagnes.filter((c) => cIds.has(c.id) && c.statut === "planifiee").length} campagne(s) planifiée(s)`} text="Lancement prévu à la mi-décembre, sous réserve de la mise à disposition des fonds." href="/campagnes" />
          </ul>
        </Panel>
        <Panel title="Activité récente" subtitle="Journal des opérations" actions={isDir ? <Button asChild variant="ghost" size="sm" className="rounded-lg text-brand-azure"><Link href="/journal">Journal <ArrowRight /></Link></Button> : undefined}>
          <ol className="relative space-y-3 border-l pl-4">
            {mine.map((e) => (
              <li key={e.id} className="relative">
                <span className={cn("absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-card", e.lu ? "bg-border" : "bg-brand-azure")} />
                <p className="text-xs leading-snug">{e.action}</p>
                <p className="text-[10px] text-muted-foreground">
                  {ROLES[e.role].short} · {fromNow(e.at)}
                </p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  )
}

function ZoneLine({ z, label }: { z: Zone; label?: string }) {
  const cov = z.objectifMenages ? z.menagesRecenses / z.objectifMenages : 0
  return (
    <div className="text-xs">
      <div className="mb-1 flex justify-between gap-2">
        <span className="truncate">
          <b className="font-medium">{z.nom}</b> {label && <span className="text-muted-foreground">· {label}</span>}
        </span>
        <span className="font-mono">{pct(cov)}</span>
      </div>
      <Meter value={cov} color={ZONE_STATUT[z.statut].color} />
    </div>
  )
}

const TONES = {
  amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  red: "bg-red-500/12 text-red-700 dark:text-red-300",
  blue: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  violet: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
}
function Alert({ icon: Icon, tone, title, text, href }: { icon: React.ElementType; tone: keyof typeof TONES; title: string; text: string; href: string }) {
  return (
    <li>
      <Link href={href} className="flex gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
          <Icon className="size-4" />
        </span>
        <span>
          <span className="block text-[13px] font-medium leading-snug">{title}</span>
          <span className="text-[11px] text-muted-foreground">{text}</span>
        </span>
      </Link>
    </li>
  )
}

function AgentDashboard() {
  const { me, campagnes, zones, paiements, agents, groupes } = useScope()
  if (!me) return null
  const c = campagnes.find((x) => x.id === me.campagneId)!
  const myZones = zones.filter((z) => z.groupeId === me.groupeId)
  const pay = payTotals(paiements)
  const groupe = groupes.find((g) => g.id === me.groupeId)
  const team = agents.filter((a) => a.groupeId === me.groupeId && a.id !== me.id)
  const chef = agents.find((a) => a.id === groupe?.chefId)
  const last = [...paiements].sort((a, b) => b.semaine.localeCompare(a.semaine, undefined, { numeric: true }))

  return (
    <>
      <Hero
        title={<>{hello()}, {me.prenom}</>}
        cta={
          <Button asChild size="lg" className="h-10 rounded-xl bg-brand-gold px-4 font-semibold text-brand-deep hover:bg-brand-gold/90">
            <Link href="/paie">
              <Wallet /> Mes paiements
            </Link>
          </Button>
        }
      >
        {FONCTIONS[me.fonction].label} · {groupe?.nom} · campagne <b className="text-white">{c.code} — {c.nom}</b>. Dernière synchronisation de votre tablette {fromNow(me.derniereSync)}.
      </Hero>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={FileCheck2} label="Fiches validées" value={me.fiches} hint="Fiches d’adressage et composition du ménage" accent="bg-brand-navy" format={num} />
        <Kpi icon={CalendarDays} label="Jours prestés" value={me.joursPrestes} hint={`Depuis le ${fmtDate(c.debut)}`} accent="bg-brand-azure" />
        <Kpi icon={CircleDollarSign} label="Total perçu" value={pay.paye} format={(n) => fmtMontant(n, true)} hint={fmtEquivalent(pay.paye)} accent="bg-emerald-600" />
        <Kpi icon={Hourglass} label="En attente de paiement" value={pay.reste} format={(n) => fmtMontant(n, true)} hint={pay.nEchec ? `${pay.nEchec} paiement(s) à relancer` : "Lot en cours de validation"} accent="bg-amber-500" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Mes zones d’affectation" subtitle={`${groupe?.nom} · ${myZones.length} zone(s)`} className="xl:col-span-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {myZones.map((z) => {
              const cov = z.objectifMenages ? z.menagesRecenses / z.objectifMenages : 0
              return (
                <div key={z.id} className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold">
                        <MapPin className="size-3.5 text-brand-azure" /> {z.nom}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {z.type} · {c.entite}
                      </div>
                    </div>
                    <ZoneBadge s={z.statut} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Meter value={cov} color={ZONE_STATUT[z.statut].color} />
                    <span className="font-mono text-xs font-semibold whitespace-nowrap">{pct(cov)}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {num(z.menagesRecenses)} / {num(z.objectifMenages)} ménages · {num(z.adressesAttribuees)} adresses
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
        <Panel title="Mon équipement & mon équipe">
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <Tablet className="size-4 text-brand-azure" /> Tablette <b className="ml-auto font-mono text-xs">{me.tablette}</b>
            </li>
            <li className="flex items-center gap-3">
              <RefreshCw className="size-4 text-brand-azure" /> Synchronisation <span className="ml-auto text-xs text-muted-foreground">{fromNow(me.derniereSync)}</span>
            </li>
            <li className="flex items-center gap-3">
              <Smartphone className="size-4 text-brand-azure" /> Paiement <span className="ml-auto text-right text-xs">{CANAUX[me.canal].short} · {me.canal === "mobile_money" ? <span className="font-mono">{me.operateur} {me.telephone}</span> : canalDetail(me)}</span>
            </li>
            <li className="flex items-center gap-3">
              <Phone className="size-4 text-brand-azure" /> Superviseur <span className="ml-auto text-xs">{SUPERVISEURS[groupe?.superviseurId ?? c.superviseurId]}</span>
            </li>
          </ul>
          <div className="mt-5 border-t pt-4">
            <div className="mb-2 text-xs font-semibold">
              {groupe?.nom} · {team.length + 1} membres
            </div>
            {chef && chef.id !== me.id && (
              <div className="mb-2 rounded-lg bg-accent/60 px-3 py-2 text-xs">
                Chef d’équipe : <b>{agentName(chef)}</b>
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {team.slice(0, 12).map((a) => (
                <span key={a.id} className="rounded-full border px-2 py-0.5 text-[11px]">
                  {a.prenom} {a.nom}
                </span>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <Panel className="mt-6" title="Mes derniers paiements" subtitle="Versements hebdomadaires · mobile money, banque ou espèces" actions={<Button asChild variant="ghost" size="sm" className="rounded-lg text-brand-azure"><Link href="/paie">Historique complet <ArrowRight /></Link></Button>}>
        <div className="divide-y">
          {last.slice(0, 5).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="grid size-9 place-items-center rounded-lg bg-secondary font-mono text-[11px] font-bold">{p.semaine}</span>
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {p.jours} jours · {num(p.fiches)} fiches
                </div>
                <div className="text-[11px] text-muted-foreground">{p.reference ? `Réf. ${p.reference} · ${fmtDate(p.payeLe!, "d MMM HH:mm")}` : p.motifEchec ?? "En cours de validation"}</div>
              </div>
              <PaiementBadge s={p.statut} />
              <span className="w-24 text-right font-mono font-semibold">{fmtMontant(p.net, true)}</span>
            </div>
          ))}
        </div>
      </Panel>
    </>
  )
}

export default function View() {
  const { user } = useScope()
  // Le chef d’équipe utilise le tableau de bord de pilotage, restreint à son équipe.
  return user.role === "agent" ? <AgentDashboard /> : <StaffDashboard />
}
