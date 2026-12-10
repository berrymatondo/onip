import type {
  AuditCategorie, AffectationStatut, AgentStatut, CampagneStatut, FormulaireChamp, FormulaireStatut, Canal, CategoriePaiement, Fonction, LotStatut, Operateur, PaiementStatut, Role, User, ZoneStatut,
} from "./types"

export const ROLES: Record<Role, { label: string; short: string; description: string; perimetre: string }> = {
  dg: {
    label: "Directeur Général",
    short: "DG",
    description: "Vue stratégique nationale ; reçoit les lots validés par la DGA Finances et approuve les montants à payer. Ne crée pas de campagne.",
    perimetre: "National · toutes campagnes",
  },
  dga: {
    label: "DGA Technique et opérations",
    short: "DGA Technique",
    description: "Crée et pilote les campagnes sur le terrain, tient le registre central des agents (import, affectations) et suit l’avancement des opérations de recensement et d’adressage.",
    perimetre: "National · toutes campagnes",
  },
  dgaf: {
    label: "DGA chargée des Finances",
    short: "DGA Finances",
    description: "Valide les lots de paie ou les renvoie au superviseur avec une note motivée, alloue les budgets par quartier, tient les barèmes et le taux de change CDF/USD (Paramètres), suit la consommation budgétaire et confirme les paiements exécutés hors plateforme.",
    perimetre: "National · toutes campagnes",
  },
  superviseur: {
    label: "Superviseur de campagne",
    short: "Superviseur",
    description: "Encadre les équipes, affecte les agents du registre, atteste la fin des travaux dans les zones et soumet les lots avec les fiches de présence.",
    perimetre: "Campagnes assignées",
  },
  chef_equipe: {
    label: "Chef d’équipe",
    short: "Chef d’équipe",
    description: "Encadre une équipe d’agents de terrain, met à jour l’avancement de ses zones, valide les fiches de recensement (saisies dans l’application ou papier scanné) et transmet les fiches de présence au superviseur.",
    perimetre: "Son équipe",
  },
  agent: {
    label: "Agent terrain",
    short: "Agent",
    description: "Consulte ses zones, recense les ménages dans l’application ou scanne ses fiches papier, suit son activité et l’historique de ses paiements.",
    perimetre: "Espace personnel",
  },
}

export const USERS: User[] = [
  { id: "u-dg", nom: "Marcellin Basengezi Mukolo", initiales: "MB", role: "dg", titre: "Directeur Général" },
  { id: "u-dga", nom: "M. Somanza", initiales: "MS", role: "dga", titre: "DGA Technique et opérations" },
  { id: "u-dgaf", nom: "Eugénie Kibaliamuni", initiales: "EK", role: "dgaf", titre: "DGA chargée des Finances" },
  { id: "u-sup1", nom: "Patrick Nsimba Makiese", initiales: "PN", role: "superviseur", titre: "Superviseur · Kinshasa Lukunga", campagneIds: ["c-kin01", "c-kin00"] },
  { id: "u-sup2", nom: "Grâce Mwamba Kitenge", initiales: "GM", role: "superviseur", titre: "Superviseure · Kinshasa Funa & Lukunga", campagneIds: ["c-kin02", "c-kin03"] },
  { id: "u-ag2", nom: "Héritier Lukusa Mpoyi", initiales: "HL", role: "chef_equipe", titre: "Chef d’équipe · Limete", agentId: "AG-0029" },
  { id: "u-ag1", nom: "Merveille Kabongo Tshibanda", initiales: "MK", role: "agent", titre: "Agent recenseur · Gombe", agentId: "AG-0001" },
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
  soumis: { label: "À valider (DGA Finances)", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300", etape: 1, attente: "dgaf" },
  valide_finances: { label: "À approuver (DG)", tone: "bg-orange-500/12 text-orange-800 dark:text-orange-300", etape: 2, attente: "dg" },
  approuve_dg: { label: "À payer (hors plateforme)", tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300", etape: 3, attente: "dgaf" },
  decaisse: { label: "Paiement confirmé", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300", etape: 4 },
  rejete: { label: "Renvoyé pour correction", tone: "bg-red-500/12 text-red-700 dark:text-red-300", etape: 0, attente: "superviseur" },
}

export const LOT_ETAPES = [
  { label: "Attestation", hint: "Superviseur" },
  { label: "Validation", hint: "DGA Finances" },
  { label: "Approbation", hint: "DG" },
  { label: "Paiement", hint: "Hors plateforme" },
  { label: "Confirmé", hint: "Journal" },
]

export const AFFECTATION_STATUT: Record<AffectationStatut, { label: string; tone: string }> = {
  active: { label: "Active", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  suspendue: { label: "Suspendue", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  cloturee: { label: "Clôturée", tone: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
}

export const FORMULAIRE_STATUT: Record<FormulaireStatut, { label: string; tone: string }> = {
  a_valider: { label: "À valider (chef d’équipe)", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  valide: { label: "Validé · données soumises", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  rejete: { label: "Rejeté · à reprendre", tone: "bg-red-500/12 text-red-700 dark:text-red-300" },
}

export const FORMULAIRE_CHAMPS: { id: FormulaireChamp; label: string; type?: "number" | "date" | "select"; options?: string[] }[] = [
  { id: "chefMenage", label: "Nom du chef de ménage" },
  { id: "sexeChef", label: "Sexe du chef de ménage", type: "select", options: ["F", "M"] },
  { id: "avenue", label: "Avenue / rue" },
  { id: "numero", label: "N° de parcelle" },
  { id: "tailleMenage", label: "Taille du ménage", type: "number" },
  { id: "telephone", label: "Téléphone du ménage" },
  { id: "typeLogement", label: "Type de logement", type: "select", options: ["Maison individuelle", "Parcelle partagée", "Appartement", "Habitat précaire"] },
  { id: "dateCollecte", label: "Date de collecte", type: "date" },
]

/** Seuil sous lequel un champ reconnu doit être vérifié manuellement. */
export const SEUIL_CONFIANCE = 0.8

/** Frais mobile money (part du montant versé), inclus dans le budget alloué. */
export const TAUX_FRAIS_MM = 0.015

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

/** Modes de règlement (ordre fixe → couleur de série). */
export const CANAUX: Record<Canal, { label: string; short: string; color: string; detail: string }> = {
  mobile_money: { label: "Mobile money", short: "Mobile money", color: "var(--series-1)", detail: "M-Pesa, Orange Money, Airtel Money, Afrimoney" },
  banque: { label: "Virement bancaire", short: "Banque", color: "var(--series-5)", detail: "Virement sur le compte de l’agent" },
  especes: { label: "Espèces", short: "Espèces", color: "var(--series-2)", detail: "Remise en caisse contre bordereau signé" },
}
export const CANAL_ORDER: Canal[] = ["mobile_money", "banque", "especes"]
export const BANQUES = ["Rawbank", "Equity BCDC", "TMB", "Ecobank", "FBNBank", "Access Bank"]

/** Détail lisible du moyen de règlement d’un paiement ou d’un agent. */
export function canalDetail(x: { canal: Canal; operateur?: Operateur; banque?: string; compte?: string; caisse?: string }) {
  if (x.canal === "banque") return [x.banque, x.compte].filter(Boolean).join(" · ") || CANAUX.banque.label
  if (x.canal === "especes") return x.caisse ?? CANAUX.especes.label
  return x.operateur ?? CANAUX.mobile_money.label
}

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

/** Taux initial ; le taux en vigueur est fixé par la DGA Finances (Paramètres) — voir src/lib/devise.ts. */
export { TAUX_CDF_DEFAUT as TAUX_CDF } from "./devise"

export const PROVINCES = [
  "Kinshasa", "Kongo-Central", "Kwango", "Kwilu", "Mai-Ndombe", "Équateur", "Sud-Ubangi", "Nord-Ubangi", "Mongala", "Tshuapa",
  "Tshopo", "Bas-Uele", "Haut-Uele", "Ituri", "Nord-Kivu", "Sud-Kivu", "Maniema", "Haut-Lomami", "Lualaba", "Haut-Katanga",
  "Tanganyika", "Lomami", "Sankuru", "Kasaï", "Kasaï-Central", "Kasaï-Oriental",
]

export const AUDIT_CATEGORIE: Record<AuditCategorie, { label: string; tone: string }> = {
  parametres: { label: "Paramètres", tone: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  paie: { label: "Paie", tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  budget: { label: "Budget", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300" },
  baremes: { label: "Barèmes", tone: "bg-orange-500/12 text-orange-800 dark:text-orange-300" },
  registre: { label: "Registre", tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300" },
  affectations: { label: "Affectations", tone: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300" },
  campagnes: { label: "Campagnes", tone: "bg-blue-500/12 text-blue-700 dark:text-blue-300" },
  habilitations: { label: "Habilitations", tone: "bg-rose-500/12 text-rose-700 dark:text-rose-300" },
}
