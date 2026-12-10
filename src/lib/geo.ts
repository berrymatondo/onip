import type { Zone } from "./types"
import { communeRef } from "./kinshasa"

export type LatLng = [number, number]

/**
 * Centre approximatif de chaque entité (commune / ville) des campagnes.
 * Sert de repli pour les zones sans coordonnées connues.
 */
export const CENTRES: Record<string, LatLng> = {
  "c-kin01": [-4.309, 15.302], // Gombe
  "c-kin02": [-4.358, 15.345], // Limete
  "c-kin03": [-4.355, 15.25], // Ngaliema
  "c-kin00": [-4.338, 15.306], // Kasa-Vubu
  "c-kc01": [-5.826, 13.458], // Matadi
  "c-hk01": [-11.664, 27.479], // Lubumbashi
  "c-nk01": [-1.68, 29.225], // Goma
}

/** Centre de la ville de Kinshasa (vue par défaut). */
export const KINSHASA: LatLng = [-4.335, 15.3]

/**
 * Position approximative du centre de chaque quartier (données de démonstration).
 * À remplacer par les limites officielles (GeoJSON) des quartiers pour une exploitation réelle.
 */
const QUARTIERS: Record<string, Record<string, LatLng>> = {
  "c-kin01": {
    Fleuve: [-4.298, 15.305],
    Commerce: [-4.306, 15.313],
    Gare: [-4.301, 15.319],
    Batetela: [-4.312, 15.301],
    "Croix-Rouge": [-4.318, 15.306],
    Golf: [-4.311, 15.287],
    "Haut-Commandement": [-4.32, 15.294],
    Lemera: [-4.305, 15.295],
    Révolution: [-4.317, 15.316],
    Clinique: [-4.323, 15.285],
  },
  "c-kin02": {
    Industriel: [-4.345, 15.335],
    Résidentiel: [-4.358, 15.338],
    Mososo: [-4.372, 15.342],
    Funa: [-4.366, 15.331],
    Kingabwa: [-4.338, 15.355],
    "Kingabwa-Village": [-4.332, 15.366],
    Mombele: [-4.376, 15.328],
    Masiala: [-4.381, 15.348],
    Agricole: [-4.352, 15.353],
    Salongo: [-4.364, 15.356],
    Mateba: [-4.371, 15.362],
    Ndanu: [-4.348, 15.345],
  },
  "c-kin03": {
    "Binza Pigeon": [-4.358, 15.258],
    "Ma Campagne": [-4.335, 15.268],
    Kinsuka: [-4.33, 15.215],
    "Mont-Fleury": [-4.329, 15.25],
    "Joli Parc": [-4.341, 15.255],
    "Djelo Binza": [-4.371, 15.245],
    Lukunga: [-4.32, 15.26],
    Musey: [-4.381, 15.256],
    Basoko: [-4.346, 15.24],
    "Anciens Combattants": [-4.338, 15.279],
    Kimpe: [-4.395, 15.241],
    Lonzo: [-4.406, 15.251],
  },
  "c-kin00": {
    ONL: [-4.33, 15.3],
    Assossa: [-4.338, 15.297],
    Lodja: [-4.342, 15.305],
    Katanga: [-4.335, 15.311],
    Salongo: [-4.346, 15.312],
    "Anc. Kasa-Vubu": [-4.328, 15.308],
    Kauka: [-4.34, 15.317],
    Lubumbashi: [-4.35, 15.304],
  },
}

/** Coordonnées d’une zone : quartier connu, sinon position déduite de la grille autour du centre de l’entité. */
export function zoneLatLng(z: Zone): LatLng {
  const known = QUARTIERS[z.campagneId]?.[z.nom]
  if (known) return known
  const [lat, lng] = CENTRES[z.campagneId] ?? communeRef(z.commune)?.centre ?? KINSHASA
  const step = 0.008
  return [lat - (z.gy - 1) * step, lng + (z.gx - 1.5) * step]
}
