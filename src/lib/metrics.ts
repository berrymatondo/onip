import type { Agent, Campagne, Paiement, Zone } from "./types"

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

export function campagneMetrics(c: Campagne, zones: Zone[], agents: Agent[], paiements: Paiement[]) {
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
    actifs: a.filter((x) => x.statut === "actif").length,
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
