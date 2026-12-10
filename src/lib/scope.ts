"use client"

import { useMemo } from "react"
import { useCurrentUser, useOnip } from "./store"
import type { Lot, Paiement, Role, User } from "./types"

/** Habilitations par profil (contrôle d’accès côté interface, démonstration). */
export const CAN = {
  /** Le DG ne crée pas de campagne. */
  creerCampagne: ["dga"] as Role[],
  modifierZone: ["dga", "superviseur", "chef_equipe"] as Role[],
  gererAgents: ["dga", "superviseur"] as Role[],
  /** Import du fichier du recrutement et complétude des identifiants. */
  importerRegistre: ["dga"] as Role[],
  affecterAgents: ["dga", "superviseur"] as Role[],
  affecterSuperviseur: ["dga"] as Role[],
  modifierBaremes: ["dgaf"] as Role[],
  rattacherBareme: ["dga", "dgaf"] as Role[],
  allouerBudget: ["dgaf"] as Role[],
  transmettrePresence: ["chef_equipe"] as Role[],
  soumettreLot: ["superviseur"] as Role[],
  /** Validation des lots de paie : DGA Finances. */
  validerLot: ["dgaf"] as Role[],
  /** Taux de change CDF/USD (Paramètres). */
  modifierTaux: ["dgaf"] as Role[],
  approuverLot: ["dg"] as Role[],
  /** Personnes habilitées par l’ONIP : confirmation des paiements exécutés hors plateforme. */
  confirmerPaiement: ["dgaf"] as Role[],
  relancer: ["dgaf"] as Role[],
  scannerFormulaire: ["agent", "chef_equipe"] as Role[],
  validerFormulaire: ["chef_equipe"] as Role[],
  exporter: ["dg", "dga", "dgaf", "superviseur"] as Role[],
}
/** Direction générale : DG, DGA Technique et opérations, DGA Finances (périmètre national). */
export const DIRECTION: Role[] = ["dg", "dga", "dgaf"]
export const STAFF: Role[] = [...DIRECTION, "superviseur"]
export const isDirection = (r: Role) => DIRECTION.includes(r)
/** Profils disposant d’une fiche agent (espace personnel). */
export const isTerrain = (r: Role) => r === "agent" || r === "chef_equipe"

export const can = (u: User, k: keyof typeof CAN) => CAN[k].includes(u.role)

/** Le lot attend-il une action de cet utilisateur ? */
export function lotAttend(u: User, l: Lot) {
  if (u.role === "superviseur") return l.statut === "brouillon" || l.statut === "rejete"
  if (u.role === "dg") return l.statut === "valide_finances"
  if (u.role === "dgaf") return l.statut === "soumis" || l.statut === "approuve_dg"
  return false
}

/** Données visibles selon le périmètre du profil connecté. */
export function useScope() {
  const user = useCurrentUser()
  const s = useOnip()
  return useMemo(() => {
    let campagneIds: Set<string>
    /** Groupes visibles : superviseur → ceux qu’il pilote ; chef d’équipe → le sien. */
    let groupeIds: Set<string> | null = null
    const me = user.agentId ? s.agents.find((a) => a.id === user.agentId) : undefined
    if (user.role === "superviseur" || user.role === "chef_equipe") {
      const gs = s.groupes.filter((g) => (user.role === "superviseur" ? g.superviseurId === user.id : g.chefId === user.agentId || g.id === me?.groupeId))
      groupeIds = new Set(gs.map((g) => g.id))
      campagneIds = new Set(gs.map((g) => g.campagneId))
    } else if (user.role === "agent") {
      campagneIds = new Set(me ? [me.campagneId] : [])
    } else campagneIds = new Set(s.campagnes.map((c) => c.id))
    const inScope = <T extends { campagneId: string }>(x: T) => campagneIds.has(x.campagneId)
    const inGroupes = <T extends { campagneId: string; groupeId: string }>(x: T) => inScope(x) && (!groupeIds || groupeIds.has(x.groupeId))
    const affectations = s.affectations.filter(inGroupes)
    // Agents visibles : ceux qui ont (ou ont eu) une affectation dans le périmètre.
    const visibles = new Set(affectations.map((a) => a.agentId))
    const agents = s.agents.filter((a) => visibles.has(a.id) || (a.campagneId && inGroupes(a)))
    const agentIds = new Set(agents.map((a) => a.id))
    const paiements: Paiement[] =
      user.role === "agent" || user.role === "chef_equipe" ? s.paiements.filter((p) => p.agentId === user.agentId)
      : groupeIds ? s.paiements.filter((p) => agentIds.has(p.agentId) && inScope(p))
      : s.paiements.filter(inScope)
    const formulaires =
      user.role === "agent" ? s.formulaires.filter((f) => f.agentId === user.agentId)
      : s.formulaires.filter(inGroupes)
    return {
      user,
      campagnes: s.campagnes.filter((c) => campagneIds.has(c.id)),
      zones: s.zones.filter(inGroupes),
      agents,
      affectations,
      groupes: s.groupes.filter((g) => inScope(g) && (!groupeIds || groupeIds.has(g.id))),
      lots: s.lots.filter(inScope),
      paiements,
      formulaires,
      activites: s.activites.filter(inScope),
      categories: s.categories,
      me,
    }
  }, [user, s])
}

export function agentName(a?: { prenom: string; nom: string; postnom: string }) {
  return a ? `${a.prenom} ${a.nom} ${a.postnom}` : "—"
}
