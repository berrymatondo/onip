"use client"

import "leaflet/dist/leaflet.css"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { useTheme } from "next-themes"
import { Circle, CircleMarker, LayersControl, MapContainer, ScaleControl, TileLayer, Tooltip } from "react-leaflet"
import { latLngBounds, type Map as LeafletMap } from "leaflet"
import { Crosshair, Eye, EyeOff, LocateFixed, Maximize2, Minimize2, Search, X } from "lucide-react"
import type { Zone, ZoneStatut } from "@/lib/types"
import { zoneLatLng, type LatLng } from "@/lib/geo"
import { ZONE_ORDER, ZONE_STATUT } from "@/lib/referentiels"
import { fromNow, num, pct } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Meter, ZoneBadge } from "./bits"

export interface GeoZoneMapProps {
  zones: Zone[]
  /** Zones mises en avant (celles de l’agent) ; les autres sont affichées en contexte. */
  highlight?: Set<string>
  highlightLabel?: string
  selected?: string
  onSelect?: (z: Zone | null) => void
  /** Actions affichées dans la fiche de la zone sélectionnée (ex. changer le statut). */
  renderActions?: (z: Zone) => ReactNode
  className?: string
}

/** Rayon indicatif d’un quartier (m). */
const RAYON = 380

/**
 * Fonds de carte gratuits et sans clé d’API — attribution obligatoire.
 * (Les fonds CARTO « basemaps » exigent désormais une clé : ne pas les utiliser.)
 */
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const ESRI_CANVAS = "Fond &copy; Esri, HERE, Garmin, &copy; contributeurs OpenStreetMap"
const FONDS = [
  { id: "plan", nom: "Plan (OpenStreetMap)", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: OSM, subdomains: "abc", maxZoom: 19 },
  { id: "hot", nom: "Humanitaire (OSM HOT)", url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", attribution: `${OSM}, style <a href="https://www.hotosm.org/">HOT</a>, hébergé par OSM France`, subdomains: "abc", maxZoom: 19 },
  { id: "clair", nom: "Plan épuré", url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", attribution: ESRI_CANVAS, subdomains: "abc", maxZoom: 16 },
  { id: "sombre", nom: "Plan sombre", url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", attribution: ESRI_CANVAS, subdomains: "abc", maxZoom: 16 },
  { id: "topo", nom: "Topographique", url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", attribution: `${OSM}, SRTM | style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)`, subdomains: "abc", maxZoom: 17 },
  { id: "satellite", nom: "Satellite", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attribution: "Imagerie &copy; Esri, Maxar, Earthstar Geographics", subdomains: "abc", maxZoom: 19 },
] as const

export default function GeoZoneMapInner({ zones, highlight, highlightLabel = "zone affectée", selected: selectedProp, onSelect, renderActions, className }: GeoZoneMapProps) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === "dark"
  const [map, setMap] = useState<LeafletMap | null>(null)
  const [statuts, setStatuts] = useState<Set<ZoneStatut>>(() => new Set(ZONE_ORDER))
  const [autres, setAutres] = useState(true)
  const [q, setQ] = useState("")
  const [plein, setPlein] = useState(false)
  const [moi, setMoi] = useState<{ pos: LatLng; precision: number } | null>(null)
  const [geoErr, setGeoErr] = useState<string | null>(null)
  const [selLocal, setSelLocal] = useState<string | null>(null)
  const selectedId = selectedProp ?? selLocal

  const placed = useMemo(() => zones.map((z) => ({ z, pos: zoneLatLng(z), mine: !highlight || highlight.has(z.id) })), [zones, highlight])
  const visibles = placed.filter((p) => statuts.has(p.z.statut) && (p.mine || autres))
  const focus = useMemo(() => {
    const f = placed.filter((p) => p.mine).map((p) => p.pos)
    return f.length ? f : placed.map((p) => p.pos)
  }, [placed])
  const sel = placed.find((p) => p.z.id === selectedId)
  const resultats = q.trim() ? placed.filter((p) => p.z.nom.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []

  const recentrer = useCallback(() => {
    if (!map || !focus.length) return
    if (focus.length === 1) map.flyTo(focus[0], 15)
    else map.flyToBounds(latLngBounds(focus), { padding: [40, 40], maxZoom: 15, duration: 0.6 })
  }, [map, focus])

  // Cadrage initial sur les zones mises en avant — seulement quand l’ensemble des zones change
  // (autre campagne), pas lorsqu’un statut est modifié.
  const focusKey = focus.map((p) => p.join(",")).join("|")
  useEffect(() => {
    if (!map || !focus.length) return
    if (focus.length === 1) map.setView(focus[0], 15)
    else map.fitBounds(latLngBounds(focus), { padding: [40, 40], maxZoom: 15 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focusKey])

  // Zone choisie depuis l’extérieur (ex. une ligne du tableau) : la carte s’y rend si elle est hors champ.
  useEffect(() => {
    if (!map || !selectedProp) return
    const z = zones.find((x) => x.id === selectedProp)
    if (!z) return
    const pos = zoneLatLng(z)
    if (!map.getBounds().pad(-0.15).contains(pos)) map.flyTo(pos, Math.max(map.getZoom(), 15), { duration: 0.6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedProp])

  // Le conteneur change de taille en plein écran : Leaflet doit recalculer.
  useEffect(() => {
    if (!map) return
    const t = setTimeout(() => map.invalidateSize(), 60)
    return () => clearTimeout(t)
  }, [map, plein])

  useEffect(() => {
    if (!plein) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPlein(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [plein])

  const choisir = (z: Zone | null, voler = false) => {
    setSelLocal(z?.id ?? null)
    onSelect?.(z)
    if (z && voler && map) map.flyTo(zoneLatLng(z), Math.max(map.getZoom(), 16), { duration: 0.6 })
  }

  const localiser = () => {
    setGeoErr(null)
    if (!navigator.geolocation) return setGeoErr("Géolocalisation indisponible sur cet appareil.")
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos: LatLng = [p.coords.latitude, p.coords.longitude]
        setMoi({ pos, precision: p.coords.accuracy })
        map?.flyTo(pos, 16)
      },
      () => setGeoErr("Position refusée ou introuvable."),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const toggleStatut = (s: ZoneStatut) =>
    setStatuts((prev) => {
      const n = new Set(prev)
      if (n.has(s)) n.delete(s)
      else n.add(s)
      return n
    })

  const fondDefaut = dark ? "sombre" : "plan"
  const btn = "flex size-8 items-center justify-center rounded-lg border bg-card/95 text-foreground shadow-sm backdrop-blur hover:bg-muted"

  return (
    <div className={cn("relative overflow-hidden rounded-xl border", plein ? "fixed inset-3 z-[60] shadow-2xl sm:inset-6" : (className ?? "h-[460px]"))}>
      <MapContainer ref={setMap} center={focus[0] ?? [-4.335, 15.3]} zoom={14} scrollWheelZoom className="geo-zone-map size-full" zoomControl={false}>
        <LayersControl position="topright">
          {FONDS.map((f) => (
            <LayersControl.BaseLayer key={`${f.id}-${fondDefaut}`} name={f.nom} checked={f.id === fondDefaut}>
              <TileLayer url={f.url} attribution={f.attribution} subdomains={f.subdomains} maxNativeZoom={f.maxZoom} maxZoom={19} />
            </LayersControl.BaseLayer>
          ))}
        </LayersControl>
        <ScaleControl position="bottomright" imperial={false} />

        {visibles.map(({ z, pos, mine }) => {
          const cov = z.objectifMenages ? z.menagesRecenses / z.objectifMenages : 0
          const cls = ["zone-path", `zone-${z.statut}`, mine ? "zone-mine" : "zone-other", selectedId === z.id ? "zone-selected" : ""].join(" ")
          return (
            <Circle key={`${z.id}-${cls}`} center={pos} radius={RAYON} className={cls} eventHandlers={{ click: () => choisir(z) }}>
              <Tooltip direction="top" offset={[0, -6]} permanent={mine && !!highlight} className="zone-label">
                <span className="font-semibold">{z.nom}</span>
                <span className="opacity-70"> · {Math.round(cov * 100)} %</span>
              </Tooltip>
            </Circle>
          )
        })}

        {moi && (
          <>
            <Circle center={moi.pos} radius={moi.precision} className="geo-me-accuracy" interactive={false} />
            <CircleMarker center={moi.pos} radius={7} className="geo-me">
              <Tooltip direction="top" offset={[0, -8]}>Ma position</Tooltip>
            </CircleMarker>
          </>
        )}
      </MapContainer>

      {/* Recherche d’un quartier */}
      <div className="absolute top-3 left-3 z-[1000] w-56 sm:w-64">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && resultats[0]) {
                choisir(resultats[0].z, true)
                setQ("")
              }
            }}
            placeholder="Rechercher un quartier…"
            aria-label="Rechercher un quartier sur la carte"
            className="h-8 w-full rounded-lg border bg-card/95 pr-2 pl-8 text-xs shadow-sm backdrop-blur outline-none focus-visible:ring-2 focus-visible:ring-brand-azure/50"
          />
        </div>
        {resultats.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-lg border bg-card text-xs shadow-lg">
            {resultats.map(({ z, mine }) => (
              <li key={z.id}>
                <button
                  type="button"
                  onClick={() => {
                    choisir(z, true)
                    setQ("")
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-muted"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: ZONE_STATUT[z.statut].color }} />
                  <span className="flex-1 truncate">{z.nom}</span>
                  {highlight && mine && <span className="text-[10px] text-brand-azure">{highlightLabel}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Outils : zoom, recentrer, localisation, plein écran */}
      <div className="absolute top-14 right-3 z-[1000] flex flex-col gap-1.5">
        <button type="button" className={btn} onClick={() => map?.zoomIn()} aria-label="Zoomer" title="Zoomer"><span className="text-base leading-none">+</span></button>
        <button type="button" className={btn} onClick={() => map?.zoomOut()} aria-label="Dézoomer" title="Dézoomer"><span className="text-base leading-none">−</span></button>
        <button type="button" className={btn} onClick={recentrer} aria-label="Recentrer sur les zones" title="Recentrer sur les zones"><Crosshair className="size-4" /></button>
        <button type="button" className={btn} onClick={localiser} aria-label="Me localiser" title="Me localiser"><LocateFixed className="size-4" /></button>
        <button type="button" className={btn} onClick={() => setPlein((v) => !v)} aria-label={plein ? "Quitter le plein écran" : "Plein écran"} title={plein ? "Quitter le plein écran (Échap)" : "Plein écran"}>
          {plein ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>

      {/* Filtres par statut (légende cliquable) */}
      <div className="absolute bottom-3 left-3 z-[1000] flex max-w-[calc(100%-7rem)] flex-wrap items-center gap-1.5">
        {ZONE_ORDER.map((s) => {
          const n = placed.filter((p) => p.z.statut === s && (p.mine || autres)).length
          const on = statuts.has(s)
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggleStatut(s)}
              aria-pressed={on}
              className={cn("flex items-center gap-1.5 rounded-full border bg-card/95 px-2.5 py-1 text-[11px] shadow-sm backdrop-blur", !on && "opacity-50 line-through")}
            >
              <span className="size-2.5 rounded-full" style={{ background: ZONE_STATUT[s].color }} />
              {ZONE_STATUT[s].label} <span className="font-mono text-muted-foreground">{n}</span>
            </button>
          )
        })}
        {highlight && placed.some((p) => !p.mine) && (
          <button type="button" onClick={() => setAutres((v) => !v)} aria-pressed={autres} className="flex items-center gap-1.5 rounded-full border bg-card/95 px-2.5 py-1 text-[11px] shadow-sm backdrop-blur">
            {autres ? <Eye className="size-3" /> : <EyeOff className="size-3" />} Autres zones
          </button>
        )}
      </div>

      {geoErr && (
        <div className="absolute top-14 left-3 z-[1000] rounded-lg border bg-card px-2.5 py-1.5 text-[11px] text-red-600 shadow-sm dark:text-red-300">{geoErr}</div>
      )}

      {/* Fiche de la zone sélectionnée */}
      {sel && (
        <div className="absolute right-3 bottom-10 z-[1000] w-64 rounded-xl border bg-card/97 p-3.5 text-xs shadow-xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-heading text-sm font-semibold">{sel.z.nom}</div>
              <div className="text-[11px] text-muted-foreground">
                {sel.z.type}
                {highlight && sel.mine ? ` · ${highlightLabel}` : ""}
              </div>
            </div>
            <button type="button" onClick={() => choisir(null)} className="rounded-md p-0.5 text-muted-foreground hover:bg-muted" aria-label="Fermer">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="mt-2"><ZoneBadge s={sel.z.statut} /></div>
          <div className="mt-3 flex items-center gap-2">
            <Meter value={sel.z.objectifMenages ? sel.z.menagesRecenses / sel.z.objectifMenages : 0} color={ZONE_STATUT[sel.z.statut].color} />
            <span className="font-mono font-semibold whitespace-nowrap">{pct(sel.z.objectifMenages ? sel.z.menagesRecenses / sel.z.objectifMenages : 0)}</span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
            <dt className="text-muted-foreground">Ménages</dt>
            <dd className="text-right font-mono">{num(sel.z.menagesRecenses)} / {num(sel.z.objectifMenages)}</dd>
            <dt className="text-muted-foreground">Adresses</dt>
            <dd className="text-right font-mono">{num(sel.z.adressesAttribuees)}</dd>
            <dt className="text-muted-foreground">Mise à jour</dt>
            <dd className="text-right">{fromNow(sel.z.majLe)}</dd>
          </dl>
          {renderActions && <div className="mt-3 border-t pt-3">{renderActions(sel.z)}</div>}
        </div>
      )}
    </div>
  )
}
