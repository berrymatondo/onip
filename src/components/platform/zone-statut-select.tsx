"use client"

import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { ZONE_ORDER, ZONE_STATUT } from "@/lib/referentiels"
import type { Zone, ZoneStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/** Changement du statut d’une zone (DGA Technique, superviseur). Utilisable au-dessus de la carte, y compris en plein écran. */
export function ZoneStatutSelect({ zone, className }: { zone: Zone; className?: string }) {
  const setZoneStatut = useOnip((s) => s.setZoneStatut)
  return (
    <Select
      value={zone.statut}
      onValueChange={(v) => {
        setZoneStatut(zone.id, v as ZoneStatut)
        toast.success(`${zone.nom} : ${ZONE_STATUT[v as ZoneStatut].label}`)
      }}
    >
      <SelectTrigger size="sm" className={cn("h-8 w-full text-xs", className)} aria-label={`Statut de ${zone.nom}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[1100]">
        {ZONE_ORDER.map((s) => (
          <SelectItem key={s} value={s}>
            <span className="size-2 rounded-sm" style={{ background: ZONE_STATUT[s].color }} /> {ZONE_STATUT[s].label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
