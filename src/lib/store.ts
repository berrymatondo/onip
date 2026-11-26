"use client"

import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { useState, useSyncExternalStore } from "react"
import type { Agent, AgentStatut, Campagne, Evenement, Role, Zone, ZoneStatut } from "./types"
import { createSeed, type Seed } from "./seed"
import { SUPERVISEURS, USERS, ZONE_STATUT } from "./referentiels"

interface State extends Seed {
  userId: string
  sidebarCollapsed: boolean
  /** Affichage de la carte des zones (mémorisé entre les visites). */
  showMap: boolean
  toggleMap: () => void
  setUser: (id: string) => void
  toggleSidebar: () => void
  reset: () => void
  markAllRead: () => void
  log: (action: string, cible: string, pour: Role[], lien?: string) => void
  setZoneStatut: (zoneId: string, statut: ZoneStatut) => void
  soumettreLot: (lotId: string) => void
  validerLot: (lotId: string) => void
  rejeterLot: (lotId: string, motif: string) => void
  approuverLot: (lotId: string) => void
  relancerPaiement: (paiementId: string) => void
  relancerEchecs: (campagneId?: string) => number
  ajouterAgent: (a: Omit<Agent, "id" | "matricule" | "fiches" | "joursPrestes" | "derniereSync" | "tablette">) => string
  setAgentStatut: (agentId: string, statut: AgentStatut) => void
  setGroupeSuperviseur: (groupeId: string, superviseurId: string) => void
  creerCampagne: (c: Omit<Campagne, "id" | "statut" | "couleur">, quartiers: string[]) => string
  setBareme: (catId: string, montant: number) => void
  signalerAnomalie: (paiementId: string, texte: string) => void
}

const fresh = () => createSeed()
const ref = (prefix: string, n = 8) => prefix + Math.floor(10 ** (n - 1) + Math.random() * 9 * 10 ** (n - 1))
const PALETTE = ["#1d4ed8", "#0891b2", "#7c3aed", "#059669", "#ea580c", "#db2777", "#0d9488", "#4f46e5", "#b45309"]

export const useOnip = create<State>()(
  persist(
    (set, get) => {
      const me = () => USERS.find((u) => u.id === get().userId)!
      const push = (e: Omit<Evenement, "id" | "at" | "acteurId" | "role">) => {
        const u = me()
        const ev: Evenement = { ...e, id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), acteurId: u.id, role: u.role, lu: false }
        set({ evenements: [ev, ...get().evenements].slice(0, 400) })
      }
      return {
        ...fresh(),
        userId: "u-dga",
        sidebarCollapsed: false,
        showMap: true,
        toggleMap: () => set({ showMap: !get().showMap }),
        setUser: (id) => set({ userId: id }),
        toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
        reset: () => set({ ...fresh() }),
        markAllRead: () => {
          const role = me().role
          set({ evenements: get().evenements.map((e) => (e.pour.includes(role) ? { ...e, lu: true } : e)) })
        },
        log: (action, cible, pour, lien) => push({ action, cible, pour, lien }),

        setZoneStatut: (zoneId, statut) => {
          const z = get().zones.find((x) => x.id === zoneId)
          if (!z || z.statut === statut) return
          const patch: Partial<Zone> = { statut, majLe: new Date().toISOString() }
          if (statut === "terminee" && z.menagesRecenses < z.objectifMenages * 0.95) {
            patch.menagesRecenses = Math.round(z.objectifMenages * 0.98)
            patch.adressesAttribuees = Math.round(z.objectifMenages * 0.93)
          }
          if (statut === "en_cours" && z.menagesRecenses === 0) {
            patch.menagesRecenses = Math.round(z.objectifMenages * 0.04)
            patch.adressesAttribuees = Math.round(z.objectifMenages * 0.035)
          }
          const zones = get().zones.map((x) => (x.id === zoneId ? { ...x, ...patch } : x))
          // Une campagne planifiée dont une zone démarre passe « en cours ».
          const campagnes = get().campagnes.map((c) =>
            c.id === z.campagneId && c.statut === "planifiee" && statut !== "preparation" ? { ...c, statut: "en_cours" as const } : c
          )
          set({ zones, campagnes })
          const c = campagnes.find((x) => x.id === z.campagneId)!
          push({ action: `Zone ${z.nom} (${c.code}) : ${ZONE_STATUT[z.statut].label} → ${ZONE_STATUT[statut].label}`, cible: z.id, lien: `/campagnes/${c.id}`, pour: ["dg", "dga", "superviseur"] })
        },

        soumettreLot: (lotId) => {
          set({ lots: get().lots.map((l) => (l.id === lotId ? { ...l, statut: "soumis", soumisLe: new Date().toISOString(), motifRejet: undefined } : l)) })
          push({ action: `Lot ${lotId} attesté et soumis pour validation`, cible: lotId, lien: "/paie", pour: ["dga"] })
        },
        validerLot: (lotId) => {
          set({ lots: get().lots.map((l) => (l.id === lotId ? { ...l, statut: "valide_dga", valideLe: new Date().toISOString() } : l)) })
          push({ action: `Lot ${lotId} validé — en attente d’approbation DG`, cible: lotId, lien: "/paie", pour: ["dg", "superviseur"] })
        },
        rejeterLot: (lotId, motif) => {
          set({ lots: get().lots.map((l) => (l.id === lotId ? { ...l, statut: "rejete", motifRejet: motif } : l)) })
          push({ action: `Lot ${lotId} renvoyé au superviseur : ${motif}`, cible: lotId, lien: "/paie", pour: ["superviseur", "dga"] })
        },
        approuverLot: (lotId) => {
          const now = new Date().toISOString()
          set({ lots: get().lots.map((l) => (l.id === lotId ? { ...l, statut: "approuve_dg", approuveLe: now } : l)) })
          push({ action: `Lot ${lotId} approuvé — ordre de paiement transmis aux opérateurs`, cible: lotId, lien: "/paie", pour: ["dga", "superviseur", "agent"] })
          // Simulation du décaissement mobile money
          setTimeout(() => {
            const done = new Date().toISOString()
            let ko = 0
            const paiements = get().paiements.map((p) => {
              if (p.lotId !== lotId) return p
              const fail = Math.random() < 0.025
              if (fail) ko++
              return fail
                ? { ...p, statut: "echec" as const, motifEchec: "Numéro non enregistré chez l’opérateur" }
                : { ...p, statut: "paye" as const, payeLe: done, reference: ref(p.operateur.slice(0, 2).toUpperCase()) }
            })
            set({ paiements, lots: get().lots.map((l) => (l.id === lotId ? { ...l, statut: "decaisse", decaisseLe: done } : l)) })
            push({ action: `Lot ${lotId} décaissé${ko ? ` — ${ko} paiement(s) en échec à relancer` : ""}`, cible: lotId, lien: "/paie", pour: ["dg", "dga", "superviseur"] })
          }, 2600)
        },
        relancerPaiement: (id) => {
          const p = get().paiements.find((x) => x.id === id)
          if (!p) return
          set({ paiements: get().paiements.map((x) => (x.id === id ? { ...x, statut: "paye", motifEchec: undefined, payeLe: new Date().toISOString(), reference: ref(x.operateur.slice(0, 2).toUpperCase()) } : x)) })
          push({ action: `Paiement ${id} relancé avec succès`, cible: id, lien: "/paie", pour: ["dga", "superviseur"] })
        },
        relancerEchecs: (campagneId) => {
          const ids = get().paiements.filter((p) => p.statut === "echec" && (!campagneId || p.campagneId === campagneId)).map((p) => p.id)
          if (!ids.length) return 0
          const now = new Date().toISOString()
          set({ paiements: get().paiements.map((x) => (ids.includes(x.id) ? { ...x, statut: "paye", motifEchec: undefined, payeLe: now, reference: ref(x.operateur.slice(0, 2).toUpperCase()) } : x)) })
          push({ action: `${ids.length} paiement(s) en échec relancé(s)`, cible: "paie", lien: "/paie", pour: ["dg", "dga", "superviseur"] })
          return ids.length
        },

        ajouterAgent: (a) => {
          const n = get().agents.length + 1
          const id = `AG-${String(n).padStart(4, "0")}`
          const c = get().campagnes.find((x) => x.id === a.campagneId)!
          const agent: Agent = {
            ...a,
            id,
            matricule: `ONIP-${c.code.slice(4, 6)}-${String(n).padStart(5, "0")}`,
            fiches: 0,
            joursPrestes: 0,
            derniereSync: new Date().toISOString(),
            tablette: `TAB-${c.code.slice(4)}-${String(n).padStart(3, "0")}`,
          }
          set({ agents: [agent, ...get().agents] })
          push({ action: `Agent ${a.prenom} ${a.nom} enregistré (${c.code})`, cible: id, lien: `/agents/${id}`, pour: ["dga", "superviseur"] })
          return id
        },
        setAgentStatut: (agentId, statut) => {
          const a = get().agents.find((x) => x.id === agentId)
          set({ agents: get().agents.map((x) => (x.id === agentId ? { ...x, statut } : x)) })
          if (a) push({ action: `Statut de ${a.prenom} ${a.nom} : ${statut}`, cible: agentId, lien: `/agents/${agentId}`, pour: ["dga", "superviseur"] })
        },
        setGroupeSuperviseur: (groupeId, superviseurId) => {
          const g = get().groupes.find((x) => x.id === groupeId)
          if (!g || g.superviseurId === superviseurId) return
          const c = get().campagnes.find((x) => x.id === g.campagneId)
          set({ groupes: get().groupes.map((x) => (x.id === groupeId ? { ...x, superviseurId } : x)) })
          push({ action: `${g.nom} (${c?.code ?? g.campagneId}) confiée à ${SUPERVISEURS[superviseurId] ?? superviseurId}`, cible: groupeId, lien: "/groupes", pour: ["dg", "dga", "superviseur"] })
        },
        creerCampagne: (c, quartiers) => {
          const n = get().campagnes.length + 1
          const id = `c-new${n}`
          const couleur = PALETTE[n % PALETTE.length]
          const campagne: Campagne = { ...c, id, statut: "planifiee", couleur }
          const gIds = [1, 2, 3].map((i) => `${id}-g${i}`)
          const cols = Math.ceil(Math.sqrt(quartiers.length * 1.6))
          const per = Math.round(c.objectifMenages / Math.max(1, quartiers.length))
          const zones: Zone[] = quartiers.map((nom, i) => ({
            id: `${id}-z${i + 1}`, campagneId: id, nom, type: "Quartier", statut: "preparation", objectifMenages: per, menagesRecenses: 0, adressesAttribuees: 0,
            groupeId: gIds[i % 3], gx: i % cols, gy: Math.floor(i / cols), majLe: new Date().toISOString(),
          }))
          set({
            campagnes: [campagne, ...get().campagnes],
            zones: [...get().zones, ...zones],
            groupes: [...get().groupes, ...gIds.map((g, i) => ({ id: g, nom: `Équipe ${"ABC"[i]}`, campagneId: id, superviseurId: c.superviseurId }))],
          })
          push({ action: `Campagne ${c.code} — ${c.nom} créée (${quartiers.length} zones)`, cible: id, lien: `/campagnes/${id}`, pour: ["dg", "superviseur"] })
          return id
        },
        setBareme: (catId, montant) => {
          const cat = get().categories.find((x) => x.id === catId)
          set({ categories: get().categories.map((x) => (x.id === catId ? { ...x, montantUSD: montant } : x)) })
          if (cat) push({ action: `Barème ${cat.code} (${cat.libelle}) : ${cat.montantUSD} → ${montant} $US`, cible: catId, lien: "/baremes", pour: ["dg"] })
        },
        signalerAnomalie: (paiementId, texte) => {
          push({ action: `Anomalie signalée sur ${paiementId} : ${texte}`, cible: paiementId, lien: "/paie", pour: ["superviseur", "dga"] })
        },
      }
    },
    {
      name: "onip-pilotage-demo-v1",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // v1 → v2 : chaque groupe est désormais piloté par un superviseur (hérité de la campagne).
      migrate: (persisted, version) => {
        const s = persisted as State
        if (version < 2 && s?.groupes) {
          s.groupes = s.groupes.map((g) => ({ ...g, superviseurId: g.superviseurId ?? s.campagnes.find((c) => c.id === g.campagneId)?.superviseurId ?? "" }))
        }
        return s
      },
    }
  )
)

export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useOnip.persist.onFinishHydration(cb),
    () => useOnip.persist.hasHydrated(),
    () => false
  )
}

export function useCurrentUser() {
  const userId = useOnip((s) => s.userId)
  return USERS.find((u) => u.id === userId) ?? USERS[1]
}

export function useNow() {
  const [now] = useState(Date.now)
  return now
}
