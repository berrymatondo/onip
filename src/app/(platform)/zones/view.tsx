"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { Eye, EyeOff, Map as MapIcon, MapPin, Search } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { can, useScope } from "@/lib/scope"
import { zoneCounts } from "@/lib/metrics"
import { ZONE_ORDER, ZONE_STATUT } from "@/lib/referentiels"
import { fromNow, num, pct } from "@/lib/format"
import type { ZoneStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Empty, ExportMenu, Meter, PageHeader, Panel, ZoneBadge } from "@/components/platform/bits"
import { GeoZoneMap } from "@/components/platform/geo-map"
import { ZoneStatutSelect } from "@/components/platform/zone-statut-select"

export default function View() {
  const { user, zones: all, campagnes, groupes, me } = useScope()
  const setZoneStatut = useOnip((s) => s.setZoneStatut)
  const sp = useSearchParams()
  const [statut, setStatut] = useState<ZoneStatut | "all">((sp.get("statut") as ZoneStatut) ?? "all")
  const [camp, setCamp] = useState("all")
  const [q, setQ] = useState("")
  const isAgent = user.role === "agent"
  const zones = isAgent ? all.filter((z) => z.groupeId === me?.groupeId) : all
  const editable = can(user, "modifierZone")
  const [selected, setSelected] = useState<string | null>(null)
  const showMap = useOnip((s) => s.showMap)
  const toggleMap = useOnip((s) => s.toggleMap)
  // Campagne affichée sur la carte : celle du filtre, sinon la première campagne en cours du périmètre.
  const defaultCamp = (campagnes.find((c) => c.statut === "en_cours" && all.some((z) => z.campagneId === c.id)) ?? campagnes.find((c) => all.some((z) => z.campagneId === c.id)))?.id
  const [mapCampState, setMapCamp] = useState<string | undefined>(undefined)
  const mapCamp = isAgent ? me?.campagneId : camp !== "all" ? camp : (mapCampState ?? defaultCamp)
  // Agent : toutes les zones de sa campagne, celles de son équipe mises en avant. Direction / superviseur : les zones du périmètre dans la campagne choisie.
  const carte = useMemo(() => all.filter((z) => z.campagneId === mapCamp), [all, mapCamp])
  const mesIds = useMemo(() => new Set(zones.map((z) => z.id)), [zones])
  const mapCampagne = campagnes.find((c) => c.id === mapCamp)
  const selectZone = (id: string) => {
    const z = all.find((x) => x.id === id)
    if (!z) return
    if (!isAgent && camp === "all") setMapCamp(z.campagneId)
    setSelected(id)
    if (showMap) document.querySelector(".geo-zone-map")?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  const list = useMemo(
    () =>
      zones
        .filter((z) => statut === "all" || z.statut === statut)
        .filter((z) => camp === "all" || z.campagneId === camp)
        .filter((z) => !q || z.nom.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => ZONE_ORDER.indexOf(b.statut) - ZONE_ORDER.indexOf(a.statut) || b.menagesRecenses - a.menagesRecenses),
    [zones, statut, camp, q]
  )
  const counts = zoneCounts(zones.filter((z) => camp === "all" || z.campagneId === camp))
  const cname = (id: string) => campagnes.find((c) => c.id === id)

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title={isAgent ? "Mes zones" : "Zones & avancement"}
        description={isAgent ? "Zones affectées à votre équipe et leur état d’avancement." : "Suivi de chaque zone selon les trois états définis par la Direction générale : en préparation, en cours, terminée."}
        actions={
          !isAgent && (
            <ExportMenu
              name="zones"
              title="Avancement des zones"
              rows={list}
              columns={[
                { key: "campagne", label: "Campagne", value: (z) => cname(z.campagneId)?.code },
                { key: "entite", label: "Entité", value: (z) => cname(z.campagneId)?.nom },
                { key: "zone", label: "Zone", value: (z) => z.nom },
                { key: "statut", label: "Statut", value: (z) => ZONE_STATUT[z.statut].label },
                { key: "equipe", label: "Équipe", value: (z) => groupes.find((g) => g.id === z.groupeId)?.nom },
                { key: "objectif", label: "Objectif ménages", value: (z) => z.objectifMenages },
                { key: "menages", label: "Ménages recensés", value: (z) => z.menagesRecenses },
                { key: "adresses", label: "Adresses attribuées", value: (z) => z.adressesAttribuees },
                { key: "couverture", label: "Couverture (%)", value: (z) => Math.round((z.menagesRecenses / z.objectifMenages) * 1000) / 10 },
              ]}
            />
          )
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(["all", ...ZONE_ORDER] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatut(s)}
            className={cn("card-elevated relative overflow-hidden p-4 text-left transition-all hover:-translate-y-0.5", statut === s && "ring-2 ring-brand-azure")}
          >
            <span className="mb-2 block h-1 w-8 rounded-full" style={{ background: s === "all" ? "var(--brand-navy)" : ZONE_STATUT[s].color }} />
            <div className="font-heading text-2xl font-bold tabular-nums">{s === "all" ? counts.total : counts[s]}</div>
            <div className="text-xs text-muted-foreground">{s === "all" ? "Toutes les zones" : ZONE_STATUT[s].label}</div>
          </button>
        ))}
      </div>

      {carte.length > 0 && (
        <Panel
          className="mb-5"
          title={isAgent ? "Cartographie de mes zones" : "Cartographie des zones"}
          subtitle={
            isAgent
              ? `${mapCampagne?.entite} · ${zones.length} zone(s) affectée(s) à votre équipe sur ${carte.length}`
              : `${mapCampagne?.code} · ${mapCampagne?.entite} · ${carte.length} zone(s)${editable ? " · cliquez une zone pour changer son statut" : ""}`
          }
          actions={
            <div className="no-print flex flex-wrap items-center gap-2">
              {!isAgent && showMap && camp === "all" && (
                <Select value={mapCamp} onValueChange={(v) => { setMapCamp(v); setSelected(null) }}>
                  <SelectTrigger size="sm" className="h-8 w-56 rounded-lg text-xs" aria-label="Campagne affichée sur la carte"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {campagnes.filter((c) => all.some((z) => z.campagneId === c.id)).map((c) => <SelectItem key={c.id} value={c.id}>{c.code} · {c.nom}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              <Button variant="outline" size="sm" className="h-8 rounded-lg" onClick={toggleMap} aria-expanded={showMap}>
                {showMap ? <><EyeOff /> Masquer la carte</> : <><Eye /> Afficher la carte</>}
              </Button>
            </div>
          }
        >
          {showMap ? (
            <GeoZoneMap
              zones={carte}
              highlight={isAgent ? mesIds : undefined}
              highlightLabel="votre équipe"
              selected={selected ?? undefined}
              onSelect={(z) => setSelected(z && (!isAgent || mesIds.has(z.id)) ? z.id : null)}
              renderActions={editable ? (z) => <ZoneStatutSelect zone={z} /> : undefined}
            />
          ) : (
            <button type="button" onClick={toggleMap} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed py-5 text-sm text-muted-foreground hover:border-brand-azure/50 hover:text-foreground">
              <MapIcon className="size-4" /> Carte masquée — cliquer pour l’afficher
            </button>
          )}
        </Panel>
      )}

      <Panel>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un quartier…" className="h-9 rounded-xl pl-9" />
          </div>
          {!isAgent && (
            <Select value={camp} onValueChange={setCamp}>
              <SelectTrigger className="h-9 w-full rounded-xl sm:w-64"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les campagnes</SelectItem>
                {campagnes.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} · {c.nom}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        {list.length === 0 ? (
          <Empty icon={MapPin} title="Aucune zone" text="Modifiez les filtres." />
        ) : (
          <div className="-mx-4 sm:-mx-5 overflow-x-auto">
            <table className="mh-2 mh-3 mh-4 mh-5 w-full text-sm md:min-w-[820px]">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Zone</th>
                  <th className="pb-2 font-medium">Campagne</th>
                  <th className="pb-2 font-medium">Équipe</th>
                  <th className="w-56 pb-2 font-medium">Couverture</th>
                  <th className="pb-2 text-right font-medium">Adresses</th>
                  <th className="px-5 pb-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {list.map((z) => {
                  const c = cname(z.campagneId)
                  const cov = z.menagesRecenses / z.objectifMenages
                  return (
                    <tr key={z.id} className={cn("border-b last:border-0 hover:bg-muted/40", selected === z.id && "bg-brand-azure/8")}>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => selectZone(z.id)}
                          title={showMap ? "Voir sur la carte" : undefined}
                          className="flex items-center gap-2 text-left font-medium hover:text-brand-azure"
                        >
                          <MapPin className="size-3.5 text-muted-foreground" /> {z.nom}
                        </button>
                        <div className="pl-5 text-[11px] text-muted-foreground">maj {fromNow(z.majLe)}</div>
                        <div className="mt-1.5 pl-5 md:hidden">
                          <div className="flex items-center gap-2">
                            <Meter value={cov} color={ZONE_STATUT[z.statut].color} className="w-20" />
                            <span className="font-mono text-[11px] font-semibold whitespace-nowrap">{pct(cov)}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">{num(z.menagesRecenses)} / {num(z.objectifMenages)} ménages</div>
                        </div>
                      </td>
                      <td>
                        {isAgent ? (
                          <span className="text-xs">{c?.nom}</span>
                        ) : (
                          <Link href={`/campagnes/${z.campagneId}?zone=${z.id}`} className="flex items-center gap-2 text-xs hover:text-brand-azure">
                            <span className="size-2 rounded-full" style={{ background: c?.couleur }} />
                            {c?.nom}
                          </Link>
                        )}
                      </td>
                      <td className="text-xs">{groupes.find((g) => g.id === z.groupeId)?.nom}</td>
                      <td className="pr-6">
                        <div className="flex items-center gap-2">
                          <Meter value={cov} color={ZONE_STATUT[z.statut].color} />
                          <span className="w-12 text-right font-mono text-xs font-semibold">{pct(cov)}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {num(z.menagesRecenses)} / {num(z.objectifMenages)} ménages
                        </div>
                      </td>
                      <td className="text-right font-mono text-xs">{num(z.adressesAttribuees)}</td>
                      <td className="px-5">
                        {editable ? (
                          <Select
                            value={z.statut}
                            onValueChange={(v) => {
                              setZoneStatut(z.id, v as ZoneStatut)
                              toast.success(`${z.nom} : ${ZONE_STATUT[v as ZoneStatut].label}`)
                            }}
                          >
                            <SelectTrigger size="sm" className="h-8 w-34 rounded-lg text-xs sm:w-40">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ZONE_ORDER.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <span className="size-2 rounded-sm" style={{ background: ZONE_STATUT[s].color }} /> {ZONE_STATUT[s].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <ZoneBadge s={z.statut} />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  )
}
