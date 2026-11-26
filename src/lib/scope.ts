"use client"

import { useMemo } from "react"
import { useCurrentUser, useOnip } from "./store"
import type { Lot, Paiement, Role, User } from "./types"

/** Habilitations par profil (contrôle d’accès côté interface, démonstration). */
export const CAN = {
  creerCampagne: ["dga"] as Role[],
  modifierZone: ["dga", "superviseur"] as Role[],
  gererAgents: ["dga", "superviseur"] as Role[],
  affecterSuperviseur: ["dga"] as Role[],
  modifierBaremes: ["dga"] as Role[],
  soumettreLot: ["superviseur"] as Role[],
  validerLot: ["dga"] as Role[],
  approuverLot: ["dg"] as Role[],
  relancer: ["dga"] as Role[],
  exporter: ["dg", "dga", "superviseur"] as Role[],
}
export const can = (u: User, k: keyof typeof CAN) => CAN[k].includes(u.role)

/** Le lot attend-il une action de cet utilisateur ? */
export function lotAttend(u: User, l: Lot) {
  if (u.role === "superviseur") return l.statut === "brouillon" || l.statut === "rejete"
  if (u.role === "dga") return l.statut === "soumis"
  if (u.role === "dg") return l.statut === "valide_dga"
  return false
}

/** Données visibles selon le périmètre du profil connecté. */
export function useScope() {
  const user = useCurrentUser()
  const s = useOnip()
  return useMemo(() => {
    let campagneIds: Set<string>
    /** Groupes visibles : pour un superviseur, uniquement ceux qu’il pilote. */
    let groupeIds: Set<string> | null = null
    if (user.role === "superviseur") {
      const gs = s.groupes.filter((g) => g.superviseurId === user.id)
      groupeIds = new Set(gs.map((g) => g.id))
      campagneIds = new Set(gs.map((g) => g.campagneId))
    } else if (user.role === "agent") {
      const a = s.agents.find((x) => x.id === user.agentId)
      campagneIds = new Set(a ? [a.campagneId] : [])
    } else campagneIds = new Set(s.campagnes.map((c) => c.id))
    const inScope = <T extends { campagneId: string }>(x: T) => campagneIds.has(x.campagneId)
    const inGroupes = <T extends { campagneId: string; groupeId: string }>(x: T) => inScope(x) && (!groupeIds || groupeIds.has(x.groupeId))
    const agents = s.agents.filter(inGroupes)
    const agentIds = new Set(agents.map((a) => a.id))
    const paiements: Paiement[] =
      user.role === "agent" ? s.paiements.filter((p) => p.agentId === user.agentId)
      : groupeIds ? s.paiements.filter((p) => agentIds.has(p.agentId))
      : s.paiements.filter(inScope)
    return {
      user,
      campagnes: s.campagnes.filter((c) => campagneIds.has(c.id)),
      zones: s.zones.filter(inGroupes),
      agents,
      groupes: s.groupes.filter((g) => inScope(g) && (!groupeIds || groupeIds.has(g.id))),
      lots: s.lots.filter(inScope),
      paiements,
      activites: s.activites.filter(inScope),
      categories: s.categories,
      me: user.agentId ? s.agents.find((a) => a.id === user.agentId) : undefined,
    }
  }, [user, s])
}

export function agentName(a?: { prenom: string; nom: string; postnom: string }) {
  return a ? `${a.prenom} ${a.nom} ${a.postnom}` : "—"
}
