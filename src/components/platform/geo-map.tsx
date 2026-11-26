"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/skeleton"
import type { GeoZoneMapProps } from "./geo-map-inner"

/** Carte géographique réelle (OpenStreetMap) des zones — chargée côté client uniquement (Leaflet). */
export const GeoZoneMap = dynamic<GeoZoneMapProps>(() => import("./geo-map-inner"), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] w-full rounded-xl" />,
})
