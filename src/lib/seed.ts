import type { Activite, Affectation, AuditEntry, Agent, Campagne, Canal, Evenement, Fonction, Formulaire, FormulaireChamp, Groupe, Lot, LotStatut, Operateur, Paiement, PieceType, Zone, ZoneStatut } from "./types"
import { BANQUES, CATEGORIES, OPERATEURS } from "./referentiels"
import { DAY, addDays, isoWeek, periodLabel, startOfWeek } from "./format"
import { zoneLatLng } from "./geo"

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
const SUP_NOMS: Record<string, string> = { "u-sup1": "Patrick Nsimba Makiese", "u-sup2": "Grâce Mwamba Kitenge" }
const ETUDES = ["Graduat (Bac+3)", "Licence (Bac+5)", "Diplôme d’État", "Graduat (Bac+3)", "Licence (Bac+5)"]

type CDef = Omit<Campagne, "debut" | "fin"> & { d0: number; d1: number; zones: string[]; agents: number; avancement: number; /** Statuts des derniers lots, du plus récent au plus ancien (les autres sont décaissés). */ lotsEnCours?: LotStatut[]; communes: string[] }

const CAMPAGNES: CDef[] = [
  { id: "c-kin01", code: "ADR-KIN-01", nom: "Gombe", niveau: "Commune", province: "Kinshasa", entite: "Commune de la Gombe", commune: "Gombe", statut: "en_cours", d0: -36, d1: 27, objectifMenages: 18400, budgetUSD: 96000, superviseurId: "u-sup1", couleur: "#1d4ed8", agents: 28, avancement: 0.72, lotsEnCours: ["soumis"],
    zones: ["Batetela", "Croix-Rouge", "Golf", "Haut-Commandement", "Lemera", "Révolution", "Clinique", "Commerce", "Fleuve", "Gare"], communes: ["Gombe", "Lingwala", "Barumbu"] },
  { id: "c-kin02", code: "ADR-KIN-02", nom: "Limete", niveau: "Commune", province: "Kinshasa", entite: "Commune de Limete", commune: "Limete", statut: "en_cours", d0: -22, d1: 40, objectifMenages: 31500, budgetUSD: 148000, superviseurId: "u-sup2", couleur: "#0891b2", agents: 36, avancement: 0.46, lotsEnCours: ["brouillon", "valide_finances", "approuve_dg"],
    zones: ["Industriel", "Résidentiel", "Mososo", "Funa", "Kingabwa", "Mombele", "Masiala", "Agricole", "Kingabwa-Village", "Salongo", "Mateba", "Ndanu"], communes: ["Limete", "Lemba", "Matete", "Ngaba"] },
  { id: "c-kin03", code: "ADR-KIN-03", nom: "Ngaliema", niveau: "Commune", province: "Kinshasa", entite: "Commune de Ngaliema", commune: "Ngaliema", statut: "en_cours", d0: -10, d1: 62, objectifMenages: 42000, budgetUSD: 186000, superviseurId: "u-sup2", couleur: "#7c3aed", agents: 40, avancement: 0.16, lotsEnCours: ["rejete"],
    zones: ["Binza Pigeon", "Ma Campagne", "Kinsuka", "Mont-Fleury", "Joli Parc", "Djelo Binza", "Lukunga", "Musey", "Basoko", "Anciens Combattants", "Kimpe", "Lonzo"], communes: ["Ngaliema", "Mont-Ngafula", "Kintambo"] },
  { id: "c-kin00", code: "ADR-KIN-00", nom: "Kasa-Vubu (pilote)", niveau: "Commune", province: "Kinshasa", entite: "Commune de Kasa-Vubu", commune: "Kasa-Vubu", statut: "cloturee", d0: -76, d1: -40, objectifMenages: 9800, budgetUSD: 52000, superviseurId: "u-sup1", couleur: "#059669", agents: 22, avancement: 1,
    zones: ["ONL", "Assossa", "Lodja", "Katanga", "Salongo", "Anc. Kasa-Vubu", "Kauka", "Lubumbashi"], communes: ["Kasa-Vubu", "Kalamu", "Bandalungwa"] },
  { id: "c-kc01", code: "ADR-KC-01", nom: "Matadi", niveau: "Ville", province: "Kongo-Central", entite: "Ville de Matadi", statut: "planifiee", d0: 19, d1: 82, objectifMenages: 27000, budgetUSD: 128000, superviseurId: "s-kc", couleur: "#ea580c", agents: 30, avancement: 0,
    zones: ["Mvuzi", "Nzanza", "Matadi-Centre", "Ville Haute", "Soyo", "Mbenza", "Kinkanda", "Belvédère", "Damar"], communes: ["Matadi", "Mvuzi", "Nzanza"] },
  { id: "c-hk01", code: "ADR-HK-01", nom: "Lubumbashi", niveau: "Ville", province: "Haut-Katanga", entite: "Ville de Lubumbashi", statut: "planifiee", d0: 19, d1: 96, objectifMenages: 64000, budgetUSD: 254000, superviseurId: "s-hk", couleur: "#db2777", agents: 44, avancement: 0,
    zones: ["Kampemba", "Kamalondo", "Katuba", "Kenya", "Ruashi", "Annexe", "Lubumbashi-Centre", "Bel-Air", "Golf", "Makutano", "Gambela", "Kalubwe"], communes: ["Lubumbashi", "Kampemba", "Katuba", "Kenya"] },
  { id: "c-nk01", code: "ADR-NK-01", nom: "Goma", niveau: "Ville", province: "Nord-Kivu", entite: "Ville de Goma", statut: "planifiee", d0: 46, d1: 118, objectifMenages: 38000, budgetUSD: 172000, superviseurId: "s-nk", couleur: "#0d9488", agents: 30, avancement: 0,
    zones: ["Himbi", "Katindo", "Mabanga", "Kyeshero", "Virunga", "Murara", "Mikeno", "Lac Vert", "Ndosho"], communes: ["Goma", "Karisimbi"] },
]

const MOTIFS_ECHEC: Record<Canal, string[]> = {
  mobile_money: ["Numéro non enregistré chez l’opérateur", "Portefeuille mobile plafonné", "Nom du titulaire non concordant", "Délai opérateur dépassé"],
  banque: ["Compte bancaire clôturé ou RIB erroné", "Nom du bénéficiaire non concordant", "Virement retourné par la banque"],
  especes: ["Agent absent lors de la remise en caisse", "Pièce d’identité non présentée"],
}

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
  const affectations: Affectation[] = []
  const formulaires: Formulaire[] = []
  let agentN = 0
  const piece = (): { pieceType: PieceType; pieceNumero: string } => {
    const u = r()
    const pieceType: PieceType = u < 0.78 ? "Carte d’électeur" : u < 0.9 ? "Passeport" : u < 0.97 ? "Permis de conduire" : "Carte de service"
    return { pieceType, pieceNumero: pieceType === "Passeport" ? `OP${Math.floor(between(1000000, 9999999))}` : `${Math.floor(between(10000000, 99999999))}${Math.floor(between(1000, 9999))}` }
  }
  const nin = () => (r() < 0.3 ? `NIN-${Math.floor(between(100000000, 999999999))}` : undefined)

  for (const def of CAMPAGNES) {
    const { d0, d1, zones: zoneNames, agents: nAgents, avancement, lotsEnCours, communes, ...base } = def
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
    const z0 = zones.length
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
        budgetUSD: 0,
        commune: def.commune,
        gx: i % cols,
        gy: Math.floor(i / cols),
        majLe: statut === "preparation" ? at(Math.min(-1, d0)) : at(-Math.floor(r() * 4), 8 + Math.floor(r() * 9)),
      })
    })

    // Budget alloué par quartier (au prorata de l’objectif ; frais mobile money inclus) — la commune consolide.
    const cz = zones.slice(z0)
    const objTot = cz.reduce((a, z) => a + z.objectifMenages, 0) || 1
    let reste = def.budgetUSD
    cz.forEach((z, i) => {
      z.budgetUSD = i === cz.length - 1 ? reste : Math.round((def.budgetUSD * z.objectifMenages) / objTot / 100) * 100
      reste -= z.budgetUSD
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
      // Mode de règlement : l’encadrement est surtout bancarisé ; une partie des recenseurs est payée en caisse.
      const u = r()
      const canal: Canal =
        fonction === "superviseur_zone" || fonction === "cartographe" ? (u < 0.7 ? "banque" : "mobile_money")
        : fonction === "chef_equipe" ? (u < 0.35 ? "banque" : u < 0.9 ? "mobile_money" : "especes")
        : u < 0.08 ? "banque" : u < 0.8 ? "mobile_money" : "especes"
      const groupeId = fonction === "superviseur_zone" || fonction === "cartographe" ? gIds[i % gIds.length] : gIds[i % gIds.length]
      const id = `AG-${String(agentN).padStart(4, "0")}`
      const cat = CATEGORIES.find((c) => c.fonction === fonction)!
      const gz = cz.filter((z) => z.groupeId === groupeId)
      const zoneId = (gz.length ? gz[i % gz.length] : cz[i % cz.length]).id
      const telephone = `+243 ${prefix} ${Math.floor(between(100, 999))} ${String(Math.floor(between(0, 9999))).padStart(4, "0")}`
      agents.push({
        id,
        matricule: `ONIP-${String(agentN).padStart(6, "0")}`,
        identifiant: `RCT-2026-${String(10000 + agentN * 7).padStart(5, "0")}`,
        mobileMoney: canal === "mobile_money" ? telephone : undefined,
        ...piece(),
        nin: nin(),
        source: "import",
        importLe: addDays(debut, -Math.floor(between(25, 35))).toISOString(),
        zoneId,
        nom: pick(NOMS),
        postnom: pick(NOMS),
        prenom: sexe === "F" ? pick(PRENOMS_F) : pick(PRENOMS_M),
        sexe,
        telephone,
        operateur: op,
        canal,
        banque: canal === "banque" ? pick(BANQUES) : undefined,
        compte: canal === "banque" ? `•••• ${String(Math.floor(between(1000, 9999)))}` : undefined,
        caisse: canal === "especes" ? `Caisse de campagne ${def.code}` : undefined,
        fonction,
        categorieId: cat.id,
        campagneId: def.id,
        groupeId,
        statut: def.statut === "cloturee" ? "actif" : r() < 0.03 ? "suspendu" : "actif",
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
        const fromEnd = weeks.length - 1 - wi
        const pend = def.statut === "en_cours" ? lotsEnCours ?? ["brouillon"] : []
        const statut: LotStatut = fromEnd < pend.length ? pend[fromEnd] : "decaisse"
        const lotId = `LOT-${def.code.slice(4)}-${isoWeek(w)}`
        const created = addDays(w, 7)
        const cgIds = gIds
        const attestees = cz.filter((z) => z.statut !== "preparation").map((z) => z.id)
        lots.push({
          id: lotId,
          campagneId: def.id,
          semaine: `S${isoWeek(w)}`,
          periode: periodLabel(w),
          statut,
          creeLe: created.toISOString(),
          soumisLe: statut !== "brouillon" ? addDays(created, 0.3).toISOString() : undefined,
          valideLe: ["valide_finances", "approuve_dg", "decaisse"].includes(statut) ? addDays(created, 0.7).toISOString() : undefined,
          approuveLe: ["approuve_dg", "decaisse"].includes(statut) ? addDays(created, 1.1).toISOString() : undefined,
          decaisseLe: statut === "decaisse" ? addDays(created, 1.6).toISOString() : undefined,
          presences: statut === "brouillon" ? cgIds.slice(1) : cgIds,
          attestation: statut === "brouillon" ? undefined : {
            le: addDays(created, 0.3).toISOString(),
            par: def.superviseurId,
            zoneIds: attestees,
            fiches: cgIds.map((g, k) => `presences-${lotId}-equipe-${String.fromCharCode(65 + k)}.pdf`),
          },
          historique: statut === "rejete" ? [
            { at: addDays(created, 0.3).toISOString(), role: "superviseur", auteur: SUP_NOMS[def.superviseurId] ?? def.superviseurId, texte: "Fin des travaux attestée ; fiches de présence jointes." },
            { at: addDays(created, 0.8).toISOString(), role: "dgaf", auteur: "Eugénie Kibaliamuni", texte: "Jours prestés de l’équipe B incohérents avec la fiche de présence du mercredi : corriger et joindre la fiche signée." },
          ] : undefined,
          motifRejet: statut === "rejete" ? "Jours prestés de l’équipe B incohérents avec la fiche de présence du mercredi : corriger et joindre la fiche signée." : undefined,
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
          // Historique : la première semaine, les agents dont le portefeuille n’était pas encore vérifié ont été payés en espèces.
          const cashFirst = firstWeek && ag.canal === "mobile_money" && r() < 0.4
          const canal: Canal = cashFirst ? "especes" : ag.canal
          const paid = statut === "decaisse"
          const fail = paid && r() < 0.035
          // Les échecs anciens ont été relancés avec succès, sauf sur les deux dernières semaines.
          const stillFailed = fail && wi >= weeks.length - 3
          paiements.push({
            id: `PAY-${lotId.slice(4)}-${ag.id.slice(3)}`,
            lotId,
            agentId: ag.id,
            campagneId: def.id,
            zoneId: ag.zoneId,
            semaine: `S${isoWeek(w)}`,
            jours,
            fiches,
            base,
            prime: Math.round(prime * 100) / 100,
            forfait,
            retenue,
            net,
            canal,
            operateur: canal === "mobile_money" ? ag.operateur : undefined,
            banque: canal === "banque" ? ag.banque : undefined,
            compte: canal === "banque" ? ag.compte : undefined,
            caisse: canal === "especes" ? ag.caisse ?? `Caisse de campagne ${def.code}` : undefined,
            statut: paid ? (stillFailed ? "echec" : "paye") : "en_attente",
            reference: !paid || stillFailed ? undefined
              : canal === "banque" ? `VIR${Math.floor(between(100000000, 999999999))}`
              : canal === "especes" ? `BRD-${Math.floor(between(100000, 999999))}`
              : `${ag.operateur.slice(0, 2).toUpperCase()}${Math.floor(between(10000000, 99999999))}`,
            payeLe: paid && !stillFailed ? addDays(created, 1.6 + r() * (canal === "banque" ? 1 : 0.2)).toISOString() : undefined,
            motifEchec: stillFailed ? pick(MOTIFS_ECHEC[canal]) : undefined,
          })
          ag.fiches += fiches
          ag.joursPrestes += jours
        })
        if (statut === "decaisse") {
          const total = paiements.filter((p) => p.lotId === lotId).reduce((a, p) => a + p.net, 0)
          evenements.push({ id: `ev-${lotId}-d`, at: addDays(created, 1.6).toISOString(), acteurId: "u-dgaf", role: "dgaf", action: `Paiements du lot ${lotId} confirmés (${Math.round(total).toLocaleString("fr-FR")} $US payés hors plateforme)`, cible: lotId, lien: "/paie", pour: ["dg", "dga", "superviseur"], lu: true })
          evenements.push({ id: `ev-${lotId}-a`, at: addDays(created, 1.1).toISOString(), acteurId: "u-dg", role: "dg", action: `Lot ${lotId} : montants approuvés par le DG — paiement à exécuter`, cible: lotId, lien: "/paie", pour: ["dgaf", "dga", "superviseur"], lu: true })
          evenements.push({ id: `ev-${lotId}-v`, at: addDays(created, 0.7).toISOString(), acteurId: "u-dgaf", role: "dgaf", action: `Lot ${lotId} validé par la DGA Finances`, cible: lotId, lien: "/paie", pour: ["dg"], lu: true })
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

    evenements.push({ id: `ev-${def.id}-c`, at: new Date(Math.min(addDays(debut, -25).getTime(), today.getTime() - 2 * DAY)).toISOString(), acteurId: "u-dga", role: "dga", action: `Campagne ${def.code} — ${def.nom} créée`, cible: def.code, lien: `/campagnes/${def.id}`, pour: ["dg", "superviseur"], lu: true })
  }

  // Événements récents (notifications)
  const recentZones = zones.filter((z) => z.statut === "terminee" && campagnes.find((c) => c.id === z.campagneId)?.statut === "en_cours").slice(0, 4)
  recentZones.forEach((z, i) => {
    const c = campagnes.find((x) => x.id === z.campagneId)!
    evenements.push({ id: `ev-z-${z.id}`, at: at(-i - 1, 16), acteurId: c.superviseurId, role: "superviseur", action: `Zone ${z.nom} (${c.code}) passée à « Terminée »`, cible: z.id, lien: `/campagnes/${c.id}`, pour: ["dg", "dga"], lu: i > 1 })
  })
  lots.filter((l) => l.statut !== "decaisse").forEach((l) => {
    const c = campagnes.find((x) => x.id === l.campagneId)!
    if (l.statut === "soumis") evenements.push({ id: `ev-${l.id}-s`, at: at(-1, 17), acteurId: c.superviseurId, role: "superviseur", action: `Lot ${l.id} : fin des travaux attestée, fiches de présence jointes — soumis à la DGA Finances`, cible: l.id, lien: "/paie", pour: ["dgaf"], lu: false })
    if (l.statut === "valide_finances") evenements.push({ id: `ev-${l.id}-v`, at: at(0, 8), acteurId: "u-dgaf", role: "dgaf", action: `Lot ${l.id} validé par la DGA Finances — montants à approuver par le DG`, cible: l.id, lien: "/paie", pour: ["dg", "superviseur"], lu: false })
    if (l.statut === "approuve_dg") evenements.push({ id: `ev-${l.id}-a`, at: at(-1, 15), acteurId: "u-dg", role: "dg", action: `Lot ${l.id} : montants approuvés par le DG — paiement à exécuter puis confirmer`, cible: l.id, lien: "/paie", pour: ["dgaf", "dga", "superviseur"], lu: false })
    if (l.statut === "rejete") evenements.push({ id: `ev-${l.id}-r`, at: at(-1, 12), acteurId: "u-dgaf", role: "dgaf", action: `Lot ${l.id} renvoyé au superviseur : ${l.motifRejet}`, cible: l.id, lien: "/paie", pour: ["superviseur"], lu: false })
    if (l.statut === "brouillon") evenements.push({ id: `ev-${l.id}-b`, at: at(0, 7), acteurId: "u-dga", role: "dga", action: `Lot ${l.id} généré — fin des travaux à attester`, cible: l.id, lien: "/paie", pour: ["superviseur", "chef_equipe"], lu: false })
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

  // Profils de démonstration : historique mixte des modes de règlement.
  const regler = (agentId: string, canal: Canal, extra: Partial<Paiement>, only?: "premier") => {
    const ps = paiements.filter((p) => p.agentId === agentId).sort((x, y) => Number(x.semaine.slice(1)) - Number(y.semaine.slice(1)))
    for (const p of only ? ps.slice(0, 1) : ps) {
      Object.assign(p, { canal, operateur: undefined, banque: undefined, compte: undefined, caisse: undefined, ...extra })
      if (p.reference) p.reference = canal === "especes" ? `BRD-${Math.floor(between(100000, 999999))}` : canal === "banque" ? `VIR${Math.floor(between(100000000, 999999999))}` : p.reference
    }
  }
  const ag2 = agents.find((a) => a.id === "AG-0029")!
  Object.assign(ag2, { canal: "banque", banque: "Rawbank", compte: "•••• 4821", caisse: undefined })
  regler("AG-0029", "banque", { banque: "Rawbank", compte: "•••• 4821" })
  regler("AG-0029", "especes", { caisse: "Caisse de campagne ADR-KIN-02" }, "premier")
  regler("AG-0001", "especes", { caisse: "Caisse de campagne ADR-KIN-01" }, "premier")

  // Affectations : une par agent mobilisé, dérivée de sa campagne, de son équipe et de son quartier.
  agents.forEach((a, k) => {
    const c = campagnes.find((x) => x.id === a.campagneId)!
    const statut = c.statut === "cloturee" ? "cloturee" : a.statut === "suspendu" ? "suspendue" : "active"
    affectations.push({
      id: `AFF-${String(k + 1).padStart(5, "0")}`, agentId: a.id, campagneId: a.campagneId, zoneId: a.zoneId!, groupeId: a.groupeId, fonction: a.fonction, categorieId: a.categorieId,
      debut: c.debut, fin: c.fin, statut, closLe: statut === "cloturee" ? c.fin : statut === "suspendue" ? at(-3) : undefined,
      motif: statut === "suspendue" ? "Absences répétées — suspension avant réaffectation" : undefined,
    })
  })

  // Vivier du registre : agents importés depuis le recrutement, pas encore affectés (dont des homonymes).
  const vivier: [string, string, string, "M" | "F"][] = [
    ["Merveille", "Kabongo", "Tshibanda", "F"], // homonyme d’un agent déjà affecté
    ["Glody", "Mukendi", "Ilunga", "M"],
    ["Glody", "Mukendi", "Ilunga", "M"], // deux homonymes dans le même fichier
  ]
  for (let k = 0; k < 34; k++) {
    const sexe = r() < 0.48 ? "F" : "M"
    vivier.push([sexe === "F" ? pick(PRENOMS_F) : pick(PRENOMS_M), pick(NOMS), pick(NOMS), sexe])
  }
  const n0 = agentN
  vivier.forEach(([prenom, nom, postnom, sexe], k) => {
    agentN++
    const op: Operateur = r() < 0.45 ? "M-Pesa" : r() < 0.65 ? "Orange Money" : "Airtel Money"
    const telephone = `+243 ${pick(OPERATEURS.find((o) => o.id === op)!.prefixes)} ${Math.floor(between(100, 999))} ${String(Math.floor(between(0, 9999))).padStart(4, "0")}`
    const fonction: Fonction = k % 9 === 4 ? "chef_equipe" : k % 15 === 7 ? "cartographe" : "recenseur"
    agents.push({
      id: `AG-${String(agentN).padStart(4, "0")}`, matricule: `ONIP-${String(agentN).padStart(6, "0")}`, identifiant: `RCT-2026-${String(20000 + (agentN - n0) * 11).padStart(5, "0")}`,
      nom, postnom, prenom, sexe, telephone, mobileMoney: telephone, operateur: op, canal: "mobile_money", ...piece(), nin: nin(), source: "import", importLe: at(-6),
      fonction, categorieId: CATEGORIES.find((c) => c.fonction === fonction)!.id, campagneId: "", groupeId: "", statut: "actif", recruteLe: at(-8), tablette: "—",
      fiches: 0, joursPrestes: 0, derniereSync: at(-6), niveauEtude: pick(ETUDES), commune: pick(["Kalamu", "Lemba", "Bandalungwa", "Masina", "Matete", "Ngaba", "Selembao"]),
    })
  })

  // Ménages recensés par l’équipe du chef d’équipe de démonstration : fiches papier scannées et saisies directes.
  const chefAg = agents.find((a) => a.id === "AG-0029")!
  const equipe = agents.filter((a) => a.groupeId === chefAg.groupeId && a.fonction === "recenseur").slice(0, 5)
  const zEq = zones.filter((z) => z.groupeId === chefAg.groupeId)
  const AVENUES = ["Av. Kasa-Vubu", "Av. de l’Université", "Av. Kianza", "Av. Mbuji-Mayi", "Av. Bongolo", "Av. des Poids Lourds", "Av. Lumbu", "Av. Nzolana"]
  const LOGEMENTS = ["Maison individuelle", "Parcelle partagée", "Appartement", "Habitat précaire"]
  for (let k = 0; k < 13 && equipe.length; k++) {
    const ag = equipe[k % equipe.length]
    const statut = k < 7 ? "a_valider" : k < 12 ? "valide" : "rejete"
    // Une fiche sur trois est saisie directement dans l’application (pas de lecture automatique).
    const saisie = k % 3 === 1
    const zone = zEq[k % Math.max(1, zEq.length)]
    const conf = (): number => Math.round((r() < 0.18 ? between(0.45, 0.79) : between(0.82, 0.99)) * 100) / 100
    const champs: Record<FormulaireChamp, string> = {
      chefMenage: `${pick(NOMS)} ${pick(NOMS)} ${pick([...PRENOMS_F, ...PRENOMS_M])}`, sexeChef: r() < 0.4 ? "F" : "M", avenue: pick(AVENUES), numero: String(Math.floor(between(1, 240))),
      tailleMenage: String(Math.floor(between(2, 11))), telephone: `+243 ${pick(["81", "84", "97", "99"])} ${Math.floor(between(100, 999))} ${Math.floor(between(1000, 9999))}`,
      typeLogement: pick(LOGEMENTS), dateCollecte: new Date(now - (3 + k * 5) * 3600_000).toISOString().slice(0, 10),
    }
    const confiance = Object.fromEntries(Object.keys(champs).map((c) => [c, saisie ? 1 : conf()])) as Record<FormulaireChamp, number>
    const centre = zone ? zoneLatLng(zone) : undefined
    formulaires.push({
      id: `${saisie ? "SD" : "FP"}-${String(k + 1).padStart(4, "0")}`, agentId: ag.id, campagneId: chefAg.campagneId, zoneId: zone?.id ?? "", groupeId: chefAg.groupeId,
      source: saisie ? "saisie" : "scan",
      position: saisie && centre ? { lat: centre[0] + between(-0.003, 0.003), lng: centre[1] + between(-0.003, 0.003), precision: Math.round(between(4, 18)) } : undefined,
      // Scans échelonnés dans le passé (jamais postérieurs à l’heure courante).
      scanneLe: new Date(now - (2 + k * 5) * 3600_000).toISOString(), scannePar: ag.id, champs, confiance, statut,
      traiteLe: statut !== "a_valider" ? new Date(now - (1 + k * 5) * 3600_000).toISOString() : undefined, traitePar: statut !== "a_valider" ? "AG-0029" : undefined,
      note: statut === "rejete" ? "Taille du ménage illisible : reprendre le formulaire auprès du ménage." : undefined,
    })
  }

  evenements.sort((a, b) => b.at.localeCompare(a.at))

  // Journal d’audit : décisions du circuit de paie et créations de campagnes déjà intervenues, plus quelques réglages financiers.
  const audit: AuditEntry[] = evenements
    .filter((e) => e.role !== "superviseur" && e.at <= new Date().toISOString() && /validé par la DGA|approuvés par le DG|confirmés|renvoyé au superviseur|créée/.test(e.action))
    .map((e) => ({
      id: `au-${e.id}`, at: e.at, acteurId: e.acteurId, role: e.role, categorie: /^Campagne/.test(e.action) ? "campagnes" : "paie",
      action: e.action.replace(/ — (montants|paiement).*$/, "").replace(/(renvoyé au superviseur) : .*$/, "$1"), cible: e.cible, lien: e.lien,
      motif: /renvoyé/.test(e.action) ? e.action.split(" : ").slice(1).join(" : ") : undefined,
    }))
  audit.push(
    { id: "au-taux-0", at: at(-45, 10), acteurId: "u-dgaf", role: "dgaf", categorie: "parametres", action: "Taux de change CDF/USD modifié", cible: "taux-cdf", avant: "1 USD = 2 800 CDF", apres: "1 USD = 2 850 CDF", motif: "Alignement sur le taux indicatif de la Banque centrale du Congo", lien: "/parametres" },
    { id: "au-bar-0", at: at(-40, 15), acteurId: "u-dgaf", role: "dgaf", categorie: "baremes", action: "Barème CAT-01 (agent recenseur, par jour presté) modifié", cible: "cat-rec", avant: "14 $US", apres: "15 $US", motif: "Note de service DG du mois", lien: "/baremes" },
    { id: "au-bud-0", at: at(-8, 11), acteurId: "u-dgaf", role: "dgaf", categorie: "budget", action: "Budget du quartier Kingabwa (Limete) modifié", cible: "Kingabwa", avant: "11 000 $US", apres: "12 500 $US", motif: "Densité de ménages supérieure aux prévisions", lien: "/budget" },
  )
  audit.sort((a, b) => b.at.localeCompare(a.at))
  return { campagnes, zones, groupes, agents, affectations, formulaires, lots, paiements, activites, evenements, audit, categories: CATEGORIES.map((c) => ({ ...c })) }
}

export type Seed = ReturnType<typeof createSeed>
