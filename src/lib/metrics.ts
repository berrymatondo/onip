import type { Affectation, Agent, Campagne, CategoriePaiement, Paiement, Zone } from "./types"
import { TAUX_FRAIS_MM } from "./referentiels"
import { DAY } from "./format"

export function sumBy<T>(xs: T[], f: (x: T) => number) {
  return xs.reduce((a, x) => a + f(x), 0)
}

export function zoneCounts(zones: Zone[]) {
  return {
    total: zones.length,
    preparation: zones.filter((z) => z.statut === "preparation").length,
    en_cours: zones.filter((z) => z.statut === "en_cours").length,
    terminee: zones.filter((z) => z.statut === "terminee").length,
  }
}

export function payTotals(ps: Paiement[]) {
  const paye = sumBy(ps.filter((p) => p.statut === "paye"), (p) => p.net)
  const attente = sumBy(ps.filter((p) => p.statut === "en_attente"), (p) => p.net)
  const echec = sumBy(ps.filter((p) => p.statut === "echec"), (p) => p.net)
  return { paye, attente, echec, reste: attente + echec, total: paye + attente + echec, nEchec: ps.filter((p) => p.statut === "echec").length }
}

export function campagneMetrics(c: Campagne, zones: Zone[], agents: Agent[], paiements: Paiement[], affectations?: Affectation[]) {
  const z = zones.filter((x) => x.campagneId === c.id)
  const a = agents.filter((x) => x.campagneId === c.id)
  const p = paiements.filter((x) => x.campagneId === c.id)
  const menages = sumBy(z, (x) => x.menagesRecenses)
  const objectif = sumBy(z, (x) => x.objectifMenages) || c.objectifMenages
  const pay = payTotals(p)
  return {
    zones: z,
    counts: zoneCounts(z),
    agents: a,
    actifs: affectations
      ? new Set(affectations.filter((x) => x.campagneId === c.id && x.statut === "active").map((x) => x.agentId)).size
      : a.filter((x) => x.statut === "actif").length,
    menages,
    adresses: sumBy(z, (x) => x.adressesAttribuees),
    objectif,
    couverture: objectif ? menages / objectif : 0,
    pay,
    consommation: c.budgetUSD ? pay.total / c.budgetUSD : 0,
  }
}

/** Agent sans synchronisation de sa tablette depuis plus de 24 h (campagne en cours). */
export function isStale(a: Agent, now: number) {
  return a.statut === "actif" && now - new Date(a.derniereSync).getTime() > 24 * 3600 * 1000
}

/** Durée d’une affectation en jours (début → fin ou date de clôture/suspension), bornes incluses. */
export function dureeAffectation(x: Affectation) {
  const fin = x.statut !== "active" && x.closLe && x.closLe < x.fin ? x.closLe : x.fin
  return Math.max(0, Math.round((new Date(fin.slice(0, 10)).getTime() - new Date(x.debut.slice(0, 10)).getTime()) / DAY) + 1)
}

/** Coût prévisionnel d’une affectation : barème journalier × durée d’affectation. */
export function coutAffectation(x: Affectation, categories: CategoriePaiement[]) {
  const cat = categories.find((c) => c.id === x.categorieId)
  return cat && cat.mode === "journalier" ? cat.montantUSD * dureeAffectation(x) : 0
}

/** Frais mobile money d’un paiement confirmé (inclus dans le budget alloué). */
export const fraisPaiement = (p: Paiement) => (p.statut === "paye" && p.canal === "mobile_money" ? p.net * TAUX_FRAIS_MM : 0)

export interface LigneBudget {
  budget: number
  prevision: number
  paye: number
  frais: number
  solde: number
  agents: number
}

/** Suivi budgétaire d’un ensemble de quartiers : budget alloué, coût prévisionnel, payé (frais MM inclus), solde. */
export function budgetZones(zs: Zone[], affectations: Affectation[], paiements: Paiement[], categories: CategoriePaiement[]): LigneBudget {
  const ids = new Set(zs.map((z) => z.id))
  const affs = affectations.filter((x) => ids.has(x.zoneId))
  const pays = paiements.filter((p) => p.zoneId && ids.has(p.zoneId) && p.statut === "paye")
  const budget = sumBy(zs, (z) => z.budgetUSD)
  const frais = sumBy(pays, fraisPaiement)
  const paye = sumBy(pays, (p) => p.net) + frais
  return { budget, prevision: sumBy(affs, (x) => coutAffectation(x, categories)), paye, frais, solde: budget - paye, agents: new Set(affs.map((x) => x.agentId)).size }
}
