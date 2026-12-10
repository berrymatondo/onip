"use client"

import { useSyncExternalStore } from "react"

type NetInfo = { effectiveType?: string; saveData?: boolean; downlink?: number; addEventListener?: (t: string, cb: () => void) => void; removeEventListener?: (t: string, cb: () => void) => void }
const conn = (): NetInfo | undefined => (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: NetInfo }).connection : undefined)

function subscribe(cb: () => void) {
  window.addEventListener("online", cb)
  window.addEventListener("offline", cb)
  conn()?.addEventListener?.("change", cb)
  return () => {
    window.removeEventListener("online", cb)
    window.removeEventListener("offline", cb)
    conn()?.removeEventListener?.("change", cb)
  }
}

/** État de la connexion : en ligne, hors ligne, ou connexion faible (2G, économie de données, < 0,5 Mb/s). */
export type Reseau = "en_ligne" | "faible" | "hors_ligne"

function snapshot(): Reseau {
  if (!navigator.onLine) return "hors_ligne"
  const c = conn()
  if (c && (c.saveData || c.effectiveType === "slow-2g" || c.effectiveType === "2g" || (c.downlink !== undefined && c.downlink > 0 && c.downlink < 0.5))) return "faible"
  return "en_ligne"
}

export function useReseau(): Reseau {
  return useSyncExternalStore(subscribe, snapshot, () => "en_ligne")
}

/** Enregistre le service worker (cache des pages, ressources et tuiles de carte) — en production uniquement. */
export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return
  if (process.env.NODE_ENV !== "production") return
  const go = () => navigator.serviceWorker.register("/sw.js").catch(() => {})
  if (document.readyState === "complete") go()
  else window.addEventListener("load", go, { once: true })
}

/** Réduit une image (photo, formulaire scanné) en JPEG pour un stockage et un transfert légers. */
export function reduireImage(file: File, max = 900, qualite = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("Image illisible"))
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(img.width * k)
        canvas.height = Math.round(img.height * k)
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL("image/jpeg", qualite))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}
