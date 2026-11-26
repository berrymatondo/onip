import type { Activite, Agent, Campagne, Evenement, Fonction, Groupe, Lot, LotStatut, Operateur, Paiement, Zone, ZoneStatut } from "./types"
import { CATEGORIES, OPERATEURS } from "./referentiels"
import { DAY, addDays, isoWeek, periodLabel, startOfWeek } from "./format"

/** Générateur pseudo-aléatoire déterministe (mêmes données à chaque réinitialisation). */
function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PRENOMS_F = ["Merveille", "Grâce", "Divine", "Christelle", "Bénédicte", "Rachel", "Dorcas", "Nathalie", "Sarah", "Prisca", "Ruth", "Carine", "Chancelvie", "Plamedi", "Esther", "Gloria", "Naomie", "Jolie", "Rebecca", "Ornella"]
const PRENOMS_M = ["Héritier", "Glody", "Exaucé", "Joël", "Fiston", "Junior", "Josué", "Trésor", "Prince", "Dieudonné", "Espoir", "Gloire", "Bienvenu", "Patrick", "Cédric", "Arsène", "Blaise", "Christian", "Daniel", "Emmanuel", "Fabrice", "Guelor", "Jonathan", "Serge"]
const NOMS = ["Kabongo", "Mukendi", "Tshibangu", "Ilunga", "Lukusa", "Kalonji", "Mputu", "Nsimba", "Makiese", "Lusamba", "Kanku", "Mulumba", "Ngoy", "Kasongo", "Mwamba", "Banza", "Mayala", "Nzuzi", "Lokanga", "Bokele", "Ekofo", "Lumbala", "Mavungu", "Kiala", "Tshimanga", "Mbala", "Kitenge", "Mondonga", "Bolamba", "Masudi", "Bahati", "Kambale", "Muhindo", "Kahindo", "Mbuyi", "Ndaya"]
const ETUDES = ["Graduat (Bac+3)", "Licence (Bac+5)", "Diplôme d’État", "Graduat (Bac+3)", "Licence (Bac+5)"]

type CDef = Omit<Campagne, "debut" | "fin"> & { d0: number; d1: number; zones: string[]; agents: number; avancement: number; lotEnCours?: LotStatut; communes: string[] }

const CAMPAGNES: CDef[] = [
  { id: "c-kin01", code: "ADR-KIN-01", nom: "Gombe", niveau: "Commune", province: "Kinshasa", entite: "Commune de la Gombe", statut: "en_cours", d0: -36, d1: 27, objectifMenages: 18400, budgetUSD: 96000, superviseurId: "u-sup1", couleur: "#1d4ed8", agents: 28, avancement: 0.72, lotEnCours: "soumis",
    zones: ["Batetela", "Croix-Rouge", "Golf", "Haut-Commandement", "Lemera", "Révolution", "Clinique", "Commerce", "Fleuve", "Gare"], communes: ["Gombe", "Lingwala", "Barumbu"] },
  { id: "c-kin02", code: "ADR-KIN-02", nom: "Limete", niveau: "Commune", province: "Kinshasa", entite: "Commune de Limete", statut: "en_cours", d0: -22, d1: 40, objectifMenages: 31500, budgetUSD: 148000, superviseurId: "u-sup2", couleur: "#0891b2", agents: 36, avancement: 0.46, lotEnCours: "valide_dga",
    zones: ["Industriel", "Résidentiel", "Mososo", "Funa", "Kingabwa", "Mombele", "Masiala", "Agricole", "Kingabwa-Village", "Salongo", "Mateba", "Ndanu"], communes: ["Limete", "Lemba", "Matete", "Ngaba"] },
  { id: "c-kin03", code: "ADR-KIN-03", nom: "Ngaliema", niveau: "Commune", province: "Kinshasa", entite: "Commune de Ngaliema", statut: "en_cours", d0: -10, d1: 62, objectifMenages: 42000, budgetUSD: 186000, superviseurId: "u-sup2", couleur: "#7c3aed", agents: 40, avancement: 0.16, lotEnCours: "brouillon",
    zones: ["Binza Pigeon", "Ma Campagne", "Kinsuka", "Mont-Fleury", "Joli Parc", "Djelo Binza", "Lukunga", "Musey", "Basoko", "Anciens Combattants", "Kimpe", "Lonzo"], communes: ["Ngaliema", "Mont-Ngafula", "Kintambo"] },
  { id: "c-kin00", code: "ADR-KIN-00", nom: "Kasa-Vubu (pilote)", niveau: "Commune", province: "Kinshasa", entite: "Commune de Kasa-Vubu", statut: "cloturee", d0: -76, d1: -40, objectifMenages: 9800, budgetUSD: 52000, superviseurId: "u-sup1", couleur: "#059669", agents: 22, avancement: 1,
    zones: ["ONL", "Assossa", "Lodja", "Katanga", "Salongo", "Anc. Kasa-Vubu", "Kauka", "Lubumbashi"], communes: ["Kasa-Vubu", "Kalamu", "Bandalungwa"] },
  { id: "c-kc01", code: "ADR-KC-01", nom: "Matadi", niveau: "Ville", province: "Kongo-Central", entite: "Ville de Matadi", statut: "planifiee", d0: 19, d1: 82, objectifMenages: 27000, budgetUSD: 128000, superviseurId: "s-kc", couleur: "#ea580c", agents: 30, avancement: 0,
    zones: ["Mvuzi", "Nzanza", "Matadi-Centre", "Ville Haute", "Soyo", "Mbenza", "Kinkanda", "Belvédère", "Damar"], communes: ["Matadi", "Mvuzi", "Nzanza"] },
  { id: "c-hk01", code: "ADR-HK-01", nom: "Lubumbashi", niveau: "Ville", province: "Haut-Katanga", entite: "Ville de Lubumbashi", statut: "planifiee", d0: 19, d1: 96, objectifMenages: 64000, budgetUSD: 254000, superviseurId: "s-hk", couleur: "#db2777", agents: 44, avancement: 0,
    zones: ["Kampemba", "Kamalondo", "Katuba", "Kenya", "Ruashi", "Annexe", "Lubumbashi-Centre", "Bel-Air", "Golf", "Makutano", "Gambela", "Kalubwe"], communes: ["Lubumbashi", "Kampemba", "Katuba", "Kenya"] },
  { id: "c-nk01", code: "ADR-NK-01", nom: "Goma", niveau: "Ville", province: "Nord-Kivu", entite: "Ville de Goma", statut: "planifiee", d0: 46, d1: 118, objectifMenages: 38000, budgetUSD: 172000, superviseurId: "s-nk", couleur: "#0d9488", agents: 30, avancement: 0,
    zones: ["Himbi", "Katindo", "Mabanga", "Kyeshero", "Virunga", "Murara", "Mikeno", "Lac Vert", "Ndosho"], communes: ["Goma", "Karisimbi"] },
]

const MOTIFS_ECHEC = ["Numéro non enregistré chez l’opérateur", "Portefeuille mobile plafonné", "Nom du titulaire non concordant", "Délai opérateur dépassé"]

export function createSeed(now = Date.now()) {
  const r = rng(243)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const between = (a: number, b: number) => a + r() * (b - a)
  const today = new Date(now)
  today.setHours(10, 0, 0, 0)
  const at = (days: number, h = 9) => {
    const d = addDays(today, days)
    d.setHours(h, Math.floor(r() * 59), 0, 0)
    return d.toISOString()
  }

  const campagnes: Campagne[] = []
  const zones: Zone[] = []
  const groupes: Groupe[] = []
  const agents: Agent[] = []
  const lots: Lot[] = []
  const paiements: Paiement[] = []
  const activites: Activite[] = []
  const evenements: Evenement[] = []
  let agentN = 0

  for (const def of CAMPAGNES) {
    const { d0, d1, zones: zoneNames, agents: nAgents, avancement, lotEnCours, communes, ...base } = def
    const debut = addDays(today, d0)
    const fin = addDays(today, d1)
    campagnes.push({ ...base, debut: debut.toISOString(), fin: fin.toISOString() })

    // Groupes (équipes)
    const nGroupes = Math.max(3, Math.round(nAgents / 9))
    const gIds: string[] = []
    for (let g = 0; g < nGroupes; g++) {
      const id = `${def.id}-g${g + 1}`
      gIds.push(id)
      groupes.push({ id, nom: `Équipe ${String.fromCharCode(65 + g)}`, campagneId: def.id, superviseurId: def.superviseurId })
    }

    // Zones
    const nz = zoneNames.length
    const cols = Math.ceil(Math.sqrt(nz * 1.6))
    const per = Math.round(def.objectifMenages / nz)
    zoneNames.forEach((nom, i) => {
      const objectif = Math.round(per * between(0.75, 1.25))
      let statut: ZoneStatut = "preparation"
      let menages = 0
      const cut = avancement * nz
      if (def.statut === "cloturee" || i < Math.floor(cut * 0.85)) {
        statut = "terminee"
        menages = Math.round(objectif * between(0.97, 1.06))
      } else if (def.statut === "en_cours" && i < Math.ceil(cut * 1.35) + 1) {
        statut = "en_cours"
        menages = Math.round(objectif * between(0.18, 0.82))
      }
      zones.push({
        id: `${def.id}-z${i + 1}`,
        campagneId: def.id,
        nom,
        type: def.niveau === "Commune" ? "Quartier" : "Quartier",
        statut,
        objectifMenages: objectif,
        menagesRecenses: menages,
        adressesAttribuees: Math.round(menages * between(0.9, 0.97)),
        groupeId: gIds[i % gIds.length],
        gx: i % cols,
        gy: Math.floor(i / cols),
        majLe: statut === "preparation" ? at(Math.min(-1, d0)) : at(-Math.floor(r() * 4), 8 + Math.floor(r() * 9)),
      })
    })

    // Agents
    const fonctionsPlan: Fonction[] = []
    fonctionsPlan.push("superviseur_zone", "cartographe")
    gIds.forEach(() => fonctionsPlan.push("chef_equipe"))
    if (nAgents > 30) fonctionsPlan.push("superviseur_zone", "cartographe")
    while (fonctionsPlan.length < nAgents) fonctionsPlan.push("recenseur")
    // Agent recenseur du profil de démonstration en tête de la campagne Gombe
    if (def.id === "c-kin01") fonctionsPlan.unshift(fonctionsPlan.pop()!)

    fonctionsPlan.forEach((fonction, i) => {
      agentN++
      const sexe = r() < 0.46 ? "F" : "M"
      const op: Operateur = r() < 0.42 ? "M-Pesa" : r() < 0.6 ? "Orange Money" : r() < 0.85 ? "Airtel Money" : "Afrimoney"
      const prefix = pick(OPERATEURS.find((o) => o.id === op)!.prefixes)
      const groupeId = fonction === "superviseur_zone" || fonction === "cartographe" ? gIds[i % gIds.length] : gIds[i % gIds.length]
      const id = `AG-${String(agentN).padStart(4, "0")}`
      const cat = CATEGORIES.find((c) => c.fonction === fonction)!
      agents.push({
        id,
        matricule: `ONIP-${def.code.slice(4, 6)}-${String(agentN).padStart(5, "0")}`,
        nom: pick(NOMS),
        postnom: pick(NOMS),
        prenom: sexe === "F" ? pick(PRENOMS_F) : pick(PRENOMS_M),
        sexe,
        telephone: `+243 ${prefix} ${Math.floor(between(100, 999))} ${String(Math.floor(between(0, 9999))).padStart(4, "0")}`,
        operateur: op,
        fonction,
        categorieId: cat.id,
        campagneId: def.id,
        groupeId,
        statut: def.statut === "cloturee" ? "sorti" : r() < 0.03 ? "suspendu" : "actif",
        recruteLe: addDays(debut, -Math.floor(between(6, 20))).toISOString(),
        tablette: `TAB-${def.code.slice(4)}-${String(i + 1).padStart(3, "0")}`,
        fiches: 0,
        joursPrestes: 0,
        derniereSync: def.statut === "en_cours" ? at(-(r() < 0.85 ? 0 : 1), 7 + Math.floor(r() * 11)) : at(Math.min(-1, d1)),
        niveauEtude: pick(ETUDES),
        commune: pick(communes),
      })
      if (fonction === "chef_equipe") {
        const g = groupes.find((x) => x.id === groupeId && !x.chefId)
        if (g) g.chefId = id
      }
    })

    // Activité quotidienne (ménages recensés) + semaines de paie
    if (def.statut !== "planifiee") {
      const totalMenages = zones.filter((z) => z.campagneId === def.id).reduce((a, z) => a + z.menagesRecenses, 0)
      const end = def.statut === "cloturee" ? fin : addDays(today, -1)
      const days: { date: Date; w: number }[] = []
      for (let t = debut.getTime(); t <= end.getTime(); t += DAY) {
        const date = new Date(t)
        const dow = date.getDay()
        const k = days.length
        const ramp = Math.min(1, 0.35 + k / 8)
        days.push({ date, w: dow === 0 ? 0 : (dow === 6 ? 0.6 : 1) * ramp * between(0.8, 1.2) })
      }
      const sw = days.reduce((a, d) => a + d.w, 0) || 1
      days.forEach((d) => {
        const menages = Math.round((totalMenages * d.w) / sw)
        activites.push({ date: d.date.toISOString().slice(0, 10), campagneId: def.id, menages, adresses: Math.round(menages * 0.94) })
      })

      // Lots de paie hebdomadaires (semaines entièrement écoulées)
      const thisWeek = startOfWeek(today).getTime()
      const campAgents = agents.filter((a) => a.campagneId === def.id)
      const weeks: Date[] = []
      for (let w = startOfWeek(debut); w.getTime() < thisWeek && w <= end; w = startOfWeek(addDays(w, 8))) weeks.push(w)
      weeks.forEach((w, wi) => {
        const last = wi === weeks.length - 1
        const statut: LotStatut = def.statut === "en_cours" && last ? lotEnCours ?? "brouillon" : "decaisse"
        const lotId = `LOT-${def.code.slice(4)}-${isoWeek(w)}`
        const created = addDays(w, 7)
        lots.push({
          id: lotId,
          campagneId: def.id,
          semaine: `S${isoWeek(w)}`,
          periode: periodLabel(w),
          statut,
          creeLe: created.toISOString(),
          soumisLe: statut !== "brouillon" ? addDays(created, 0.3).toISOString() : undefined,
          valideLe: ["valide_dga", "approuve_dg", "decaisse"].includes(statut) ? addDays(created, 0.9).toISOString() : undefined,
          approuveLe: statut === "decaisse" ? addDays(created, 1.4).toISOString() : undefined,
          decaisseLe: statut === "decaisse" ? addDays(created, 1.6).toISOString() : undefined,
        })
        const firstWeek = wi === 0
        campAgents.forEach((ag) => {
          const maxJ = firstWeek ? Math.min(6, Math.max(1, Math.round((addDays(w, 7).getTime() - debut.getTime()) / DAY) - 1)) : 6
          const jours = Math.max(0, Math.min(maxJ, Math.round(between(maxJ - 2.4, maxJ + 0.4))))
          if (jours === 0) return
          const cat = CATEGORIES.find((c) => c.id === ag.categorieId)!
          const rate = ag.fonction === "recenseur" ? between(16, 31) : ag.fonction === "chef_equipe" ? between(4, 9) : 0
          const fiches = Math.round(jours * rate)
          const base = jours * cat.montantUSD
          const prime = ag.fonction === "recenseur" ? Math.max(0, fiches - jours * 20) * 0.12 : 0
          const forfait = jours >= 3 ? 10 : 0
          const retenue = r() < 0.05 ? 5 : 0
          const net = Math.round((base + prime + forfait - retenue) * 100) / 100
          const paid = statut === "decaisse"
          const fail = paid && r() < 0.035
          // Les échecs anciens ont été relancés avec succès, sauf sur les deux dernières semaines.
          const stillFailed = fail && wi >= weeks.length - 3
          paiements.push({
            id: `PAY-${lotId.slice(4)}-${ag.id.slice(3)}`,
            lotId,
            agentId: ag.id,
            campagneId: def.id,
            semaine: `S${isoWeek(w)}`,
            jours,
            fiches,
            base,
            prime: Math.round(prime * 100) / 100,
            forfait,
            retenue,
            net,
            operateur: ag.operateur,
            statut: paid ? (stillFailed ? "echec" : "paye") : "en_attente",
            reference: paid && !stillFailed ? `${ag.operateur.slice(0, 2).toUpperCase()}${Math.floor(between(10000000, 99999999))}` : undefined,
            payeLe: paid && !stillFailed ? addDays(created, 1.6 + r() * 0.2).toISOString() : undefined,
            motifEchec: stillFailed ? pick(MOTIFS_ECHEC) : undefined,
          })
          ag.fiches += fiches
          ag.joursPrestes += jours
        })
        if (statut === "decaisse") {
          const total = paiements.filter((p) => p.lotId === lotId).reduce((a, p) => a + p.net, 0)
          evenements.push({ id: `ev-${lotId}-d`, at: addDays(created, 1.6).toISOString(), acteurId: "u-dg", role: "dg", action: `Lot ${lotId} approuvé et décaissé (${Math.round(total).toLocaleString("fr-FR")} $US)`, cible: lotId, lien: "/paie", pour: ["dga", "superviseur"], lu: true })
          evenements.push({ id: `ev-${lotId}-v`, at: addDays(created, 0.9).toISOString(), acteurId: "u-dga", role: "dga", action: `Lot ${lotId} validé`, cible: lotId, lien: "/paie", pour: ["dg"], lu: true })
        }
      })
      // Semaine en cours (non encore payée) : on ajoute l’activité partielle aux cumuls.
      if (def.statut === "en_cours") {
        const elapsed = Math.max(0, Math.min(6, Math.round((today.getTime() - thisWeek) / DAY)))
        campAgents.forEach((ag) => {
          ag.joursPrestes += elapsed
          if (ag.fonction === "recenseur") ag.fiches += Math.round(elapsed * between(16, 30))
        })
      }
    }

    evenements.push({ id: `ev-${def.id}-c`, at: addDays(debut, -25).toISOString(), acteurId: "u-dga", role: "dga", action: `Campagne ${def.code} — ${def.nom} créée`, cible: def.code, lien: `/campagnes/${def.id}`, pour: ["dg", "superviseur"], lu: true })
  }

  // Événements récents (notifications)
  const recentZones = zones.filter((z) => z.statut === "terminee" && campagnes.find((c) => c.id === z.campagneId)?.statut === "en_cours").slice(0, 4)
  recentZones.forEach((z, i) => {
    const c = campagnes.find((x) => x.id === z.campagneId)!
    evenements.push({ id: `ev-z-${z.id}`, at: at(-i - 1, 16), acteurId: c.superviseurId, role: "superviseur", action: `Zone ${z.nom} (${c.code}) passée à « Terminée »`, cible: z.id, lien: `/campagnes/${c.id}`, pour: ["dg", "dga"], lu: i > 1 })
  })
  lots.filter((l) => l.statut !== "decaisse").forEach((l) => {
    const c = campagnes.find((x) => x.id === l.campagneId)!
    if (l.statut === "soumis") evenements.push({ id: `ev-${l.id}-s`, at: at(-1, 17), acteurId: c.superviseurId, role: "superviseur", action: `Lot ${l.id} attesté et soumis pour validation`, cible: l.id, lien: "/paie", pour: ["dga"], lu: false })
    if (l.statut === "valide_dga") evenements.push({ id: `ev-${l.id}-v`, at: at(0, 8), acteurId: "u-dga", role: "dga", action: `Lot ${l.id} validé — en attente d’approbation DG`, cible: l.id, lien: "/paie", pour: ["dg", "superviseur"], lu: false })
    if (l.statut === "brouillon") evenements.push({ id: `ev-${l.id}-b`, at: at(0, 7), acteurId: "u-dga", role: "dga", action: `Lot ${l.id} généré — présences à attester`, cible: l.id, lien: "/paie", pour: ["superviseur"], lu: false })
  })
  evenements.push({ id: "ev-fdsu", at: at(-3, 11), acteurId: "u-dga", role: "dga", action: "Connectivité FDSU activée sur 4 sites de Ngaliema", cible: "FDSU", lien: "/interoperabilite", pour: ["dg", "superviseur"], lu: false })

  // Profils de démonstration : noms fixes
  const fix = (id: string, prenom: string, nom: string, postnom: string, sexe: "M" | "F") => {
    const a = agents.find((x) => x.id === id)
    if (a) Object.assign(a, { prenom, nom, postnom, sexe, statut: "actif" })
  }
  fix("AG-0001", "Merveille", "Kabongo", "Tshibanda", "F")
  const chef = agents.find((a) => a.campagneId === "c-kin02" && a.fonction === "chef_equipe")!
  if (chef.id !== "AG-0029") {
    // garantit l’identifiant attendu par le profil de démonstration
    const other = agents.find((a) => a.id === "AG-0029")!
    const tmp = chef.id
    other.id = tmp
    chef.id = "AG-0029"
    paiements.forEach((p) => {
      if (p.agentId === "AG-0029") p.agentId = "__tmp"
      if (p.agentId === tmp) p.agentId = "AG-0029"
    })
    paiements.forEach((p) => p.agentId === "__tmp" && (p.agentId = tmp))
    groupes.forEach((g) => {
      if (g.chefId === tmp) g.chefId = "AG-0029"
      else if (g.chefId === "AG-0029") g.chefId = tmp
    })
  }
  fix("AG-0029", "Héritier", "Lukusa", "Mpoyi", "M")

  evenements.sort((a, b) => b.at.localeCompare(a.at))
  return { campagnes, zones, groupes, agents, lots, paiements, activites, evenements, categories: CATEGORIES.map((c) => ({ ...c })) }
}

export type Seed = ReturnType<typeof createSeed>
