import type {
  AgentStatut, CampagneStatut, CategoriePaiement, Fonction, LotStatut, Operateur, PaiementStatut, Role, User, ZoneStatut,
} from "./types"

export const ROLES: Record<Role, { label: string; short: string; description: string; perimetre: string }> = {
  dg: {
    label: "Directeur Général",
    short: "DG",
    description: "Vue stratégique nationale, arbitrages et approbation finale des lots de paie avant décaissement.",
    perimetre: "National · toutes campagnes",
  },
  dga: {
    label: "Directeur Général Adjoint",
    short: "DGA",
    description: "Pilotage opérationnel des campagnes, validation des lots de paie, ressources humaines et barèmes.",
    perimetre: "National · toutes campagnes",
  },
  superviseur: {
    label: "Superviseur de campagne",
    short: "Superviseur",
    description: "Encadre les équipes terrain, met à jour l’avancement des zones et atteste les présences pour la paie.",
    perimetre: "Campagnes assignées",
  },
  agent: {
    label: "Agent terrain",
    short: "Agent",
    description: "Consulte ses zones, son activité d’adressage et l’historique de ses paiements mobile money.",
    perimetre: "Espace personnel",
  },
}

export const USERS: User[] = [
  { id: "u-dg", nom: "Jean-Pierre Lokwa Mbala", initiales: "JL", role: "dg", titre: "Directeur Général" },
  { id: "u-dga", nom: "Christine Ngalula Kabeya", initiales: "CN", role: "dga", titre: "Directrice Générale Adjointe" },
  { id: "u-sup1", nom: "Patrick Nsimba Makiese", initiales: "PN", role: "superviseur", titre: "Superviseur · Kinshasa Lukunga", campagneIds: ["c-kin01", "c-kin00"] },
  { id: "u-sup2", nom: "Grâce Mwamba Kitenge", initiales: "GM", role: "superviseur", titre: "Superviseure · Kinshasa Funa & Lukunga", campagneIds: ["c-kin02", "c-kin03"] },
  { id: "u-ag1", nom: "Merveille Kabongo Tshibanda", initiales: "MK", role: "agent", titre: "Agent recenseur · Gombe", agentId: "AG-0001" },
  { id: "u-ag2", nom: "Héritier Lukusa Mpoyi", initiales: "HL", role: "agent", titre: "Chef d’équipe · Limete", agentId: "AG-0029" },
]

/** Superviseurs n’ayant pas de compte de démonstration. */
export const SUPERVISEURS: Record<string, string> = {
  "u-sup1": "Patrick Nsimba Makiese",
  "u-sup2": "Grâce Mwamba Kitenge",
  "s-kc": "Didier Nzuzi Mavungu",
  "s-hk": "Aline Kasongo Banza",
  "s-nk": "Josué Bahati Mirindi",
}

export const CAMPAGNE_STATUT: Record<CampagneStatut, { label: string; tone: string; dot: string }> = {
  planifiee: { label: "Planifiée", tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300", dot: "bg-violet-500" },
  en_cours: { label: "En cours", tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300", dot: "bg-sky-500" },
  cloturee: { label: "Clôturée", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500" },
}

/** Les trois états d’avancement demandés par la Direction générale. */
export const ZONE_STATUT: Record<ZoneStatut, { label: string; short: string; color: string; tone: string }> = {
  preparation: { label: "En préparation", short: "Préparation", color: "var(--series-4)", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  en_cours: { label: "En cours", short: "En cours", color: "var(--series-1)", tone: "bg-blue-500/12 text-blue-700 dark:text-blue-300" },
  terminee: { label: "Terminée", short: "Terminée", color: "var(--series-3)", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
}
export const ZONE_ORDER: ZoneStatut[] = ["preparation", "en_cours", "terminee"]

export const LOT_STATUT: Record<LotStatut, { label: string; tone: string; etape: number; attente?: Role }> = {
  brouillon: { label: "À attester", tone: "bg-slate-500/10 text-slate-700 dark:text-slate-300", etape: 0, attente: "superviseur" },
  soumis: { label: "À valider (DGA)", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300", etape: 1, attente: "dga" },
  valide_dga: { label: "À approuver (DG)", tone: "bg-orange-500/12 text-orange-800 dark:text-orange-300", etape: 2, attente: "dg" },
  approuve_dg: { label: "Décaissement…", tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300", etape: 3 },
  decaisse: { label: "Décaissé", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300", etape: 4 },
  rejete: { label: "Rejeté", tone: "bg-red-500/12 text-red-700 dark:text-red-300", etape: 0, attente: "superviseur" },
}

export const LOT_ETAPES = [
  { label: "Attestation", hint: "Superviseur" },
  { label: "Validation", hint: "DGA" },
  { label: "Approbation", hint: "DG" },
  { label: "Envoi", hint: "Mobile money" },
  { label: "Payé", hint: "Confirmé" },
]

export const PAIEMENT_STATUT: Record<PaiementStatut, { label: string; tone: string }> = {
  en_attente: { label: "En attente", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  paye: { label: "Payé", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  echec: { label: "Échec", tone: "bg-red-500/12 text-red-700 dark:text-red-300" },
}

export const AGENT_STATUT: Record<AgentStatut, { label: string; tone: string }> = {
  actif: { label: "Actif", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  suspendu: { label: "Suspendu", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  sorti: { label: "Fin de contrat", tone: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
}

export const FONCTIONS: Record<Fonction, { label: string; short: string }> = {
  recenseur: { label: "Agent recenseur", short: "Recenseur" },
  chef_equipe: { label: "Chef d’équipe", short: "Chef d’équipe" },
  superviseur_zone: { label: "Superviseur de zone", short: "Sup. zone" },
  cartographe: { label: "Cartographe", short: "Cartographe" },
}

/** Ordre fixe des opérateurs → couleur de série (palette validée daltonisme). */
export const OPERATEURS: { id: Operateur; color: string; prefixes: string[] }[] = [
  { id: "M-Pesa", color: "var(--series-1)", prefixes: ["81", "82", "83"] },
  { id: "Orange Money", color: "var(--series-3)", prefixes: ["84", "85", "89"] },
  { id: "Airtel Money", color: "var(--series-4)", prefixes: ["97", "98", "99"] },
  { id: "Afrimoney", color: "var(--series-5)", prefixes: ["90", "91"] },
]

export const CATEGORIES: CategoriePaiement[] = [
  { id: "cat-rec", code: "CAT-01", libelle: "Agent recenseur", fonction: "recenseur", mode: "journalier", montantUSD: 15, description: "Indemnité journalière de terrain — fiche d’adressage et composition du ménage." },
  { id: "cat-che", code: "CAT-02", libelle: "Chef d’équipe", fonction: "chef_equipe", mode: "journalier", montantUSD: 22, description: "Encadrement d’une équipe de 6 à 10 recenseurs, contrôle qualité des fiches." },
  { id: "cat-sup", code: "CAT-03", libelle: "Superviseur de zone", fonction: "superviseur_zone", mode: "journalier", montantUSD: 35, description: "Supervision de plusieurs équipes, attestation des présences." },
  { id: "cat-car", code: "CAT-04", libelle: "Cartographe", fonction: "cartographe", mode: "journalier", montantUSD: 28, description: "Repérage, délimitation des zones et géoréférencement." },
  { id: "prm-fic", code: "PRM-01", libelle: "Prime de performance", fonction: "toutes", mode: "par_fiche", montantUSD: 0.12, description: "Par fiche validée au-delà de 20 fiches par jour presté (recenseurs)." },
  { id: "frf-com", code: "FRF-01", libelle: "Forfait communication & transport", fonction: "toutes", mode: "forfait_hebdo", montantUSD: 10, description: "Forfait hebdomadaire versé à tout agent ayant presté au moins 3 jours." },
]

export const MODE_LABEL: Record<CategoriePaiement["mode"], string> = {
  journalier: "par jour presté",
  par_fiche: "par fiche",
  forfait_hebdo: "par semaine",
}

export const TAUX_CDF = 2850

export const PROVINCES = [
  "Kinshasa", "Kongo-Central", "Kwango", "Kwilu", "Mai-Ndombe", "Équateur", "Sud-Ubangi", "Nord-Ubangi", "Mongala", "Tshuapa",
  "Tshopo", "Bas-Uele", "Haut-Uele", "Ituri", "Nord-Kivu", "Sud-Kivu", "Maniema", "Haut-Lomami", "Lualaba", "Haut-Katanga",
  "Tanganyika", "Lomami", "Sankuru", "Kasaï", "Kasaï-Central", "Kasaï-Oriental",
]
