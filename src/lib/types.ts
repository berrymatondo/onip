/** dga = Directeur général adjoint ; dgaf = DGA chargée des Finances ; chef_equipe = entre le superviseur et l’agent de terrain. */
export type Role = "dg" | "dga" | "dgaf" | "superviseur" | "chef_equipe" | "agent"

export interface User {
  id: string
  nom: string
  initiales: string
  role: Role
  titre: string
  /** Campagnes rattachées (superviseur) ; vide = périmètre national. */
  campagneIds?: string[]
  /** Fiche agent associée (profil Agent terrain). */
  agentId?: string
}

export type CampagneStatut = "planifiee" | "en_cours" | "cloturee"
export type ZoneStatut = "preparation" | "en_cours" | "terminee"
export type Niveau = "Commune" | "Ville" | "Territoire" | "Province"

export interface Campagne {
  id: string
  code: string
  nom: string
  niveau: Niveau
  province: string
  entite: string
  statut: CampagneStatut
  debut: string
  fin: string
  objectifMenages: number
  /** Budget alloué (USD) = somme des budgets des quartiers ; frais mobile money inclus. */
  budgetUSD: number
  superviseurId: string
  couleur: string
  /** Commune du référentiel de Kinshasa (une seule campagne active par commune). */
  commune?: string
}

export interface Zone {
  id: string
  campagneId: string
  nom: string
  type: "Quartier" | "Secteur" | "Groupement"
  statut: ZoneStatut
  objectifMenages: number
  menagesRecenses: number
  adressesAttribuees: number
  groupeId: string
  /** Budget alloué au quartier (USD), frais mobile money inclus. */
  budgetUSD: number
  /** Commune du référentiel (positionnement sur la carte). */
  commune?: string
  /** Position dans la grille de la carte schématique */
  gx: number
  gy: number
  majLe: string
}

export type Fonction = "recenseur" | "chef_equipe" | "superviseur_zone" | "cartographe"
export type Operateur = "M-Pesa" | "Orange Money" | "Airtel Money" | "Afrimoney"
/** Mode de règlement : mobile money, virement bancaire ou remise en espèces. */
export type Canal = "mobile_money" | "banque" | "especes"
export type AgentStatut = "actif" | "suspendu" | "sorti"

export type PieceType = "Carte d’électeur" | "Passeport" | "Permis de conduire" | "Carte de service"

/**
 * Fiche du registre central des agents (indépendante des campagnes).
 * `id` est l’identifiant unique et permanent attribué par la plateforme ; `identifiant` est celui
 * fourni par le département chargé du recrutement avant import.
 */
export interface Agent {
  id: string
  matricule: string
  /** Identifiant unique fourni par le recrutement (fichier d’import). */
  identifiant: string
  /** Numéro mobile money (unicité à valider). */
  mobileMoney?: string
  pieceType?: PieceType
  pieceNumero?: string
  /** Numéro d’identification national, dès attribution. */
  nin?: string
  /** Photo d’identité (data URL réduite). */
  photo?: string
  source: "import" | "saisie"
  importLe?: string
  nom: string
  postnom: string
  prenom: string
  sexe: "M" | "F"
  telephone: string
  /** Portefeuille mobile money (numéro = téléphone). */
  operateur: Operateur
  /** Mode de règlement habituel de l’agent. */
  canal: Canal
  /** Virement : banque et compte (masqué). */
  banque?: string
  compte?: string
  /** Espèces : caisse où l’agent retire sa paie. */
  caisse?: string
  fonction: Fonction
  /** Barème de rémunération rattaché à l’agent. */
  categorieId: string
  /** Affectation courante (ou la plus récente) ; vide si l’agent n’a jamais été affecté. */
  campagneId: string
  groupeId: string
  zoneId?: string
  statut: AgentStatut
  recruteLe: string
  tablette: string
  /** Fiches d’adressage validées (cumul) */
  fiches: number
  joursPrestes: number
  derniereSync: string
  niveauEtude: string
  commune: string
}

export type AffectationStatut = "active" | "suspendue" | "cloturee"

/** Affectation d’un agent du registre à une campagne (quartier, équipe, fonction, période). */
export interface Affectation {
  id: string
  agentId: string
  campagneId: string
  zoneId: string
  groupeId: string
  fonction: Fonction
  categorieId: string
  debut: string
  fin: string
  statut: AffectationStatut
  /** Date de clôture ou de suspension effective. */
  closLe?: string
  motif?: string
}

export interface Groupe {
  id: string
  nom: string
  campagneId: string
  /** Superviseur qui pilote le groupe (tout agent de terrain relève d’un groupe, donc d’un superviseur). */
  superviseurId: string
  /** Chef d’équipe (agent) désigné au sein du groupe. */
  chefId?: string
}

export interface CategoriePaiement {
  id: string
  code: string
  libelle: string
  fonction: Fonction | "toutes"
  mode: "journalier" | "par_fiche" | "forfait_hebdo"
  montantUSD: number
  description: string
}

/** brouillon → soumis (superviseur) → valide_finances (DGA Finances) → approuve_dg (DG) → decaisse (paiement confirmé). */
export type LotStatut = "brouillon" | "soumis" | "valide_finances" | "approuve_dg" | "decaisse" | "rejete"
export type PaiementStatut = "en_attente" | "paye" | "echec"

export interface Paiement {
  id: string
  lotId: string
  agentId: string
  campagneId: string
  /** Quartier d’affectation de l’agent (suivi budgétaire). */
  zoneId?: string
  semaine: string
  jours: number
  fiches: number
  base: number
  prime: number
  forfait: number
  retenue: number
  net: number
  canal: Canal
  /** Renseigné pour le mobile money. */
  operateur?: Operateur
  /** Renseigné pour un virement. */
  banque?: string
  compte?: string
  /** Renseigné pour une remise en espèces. */
  caisse?: string
  statut: PaiementStatut
  reference?: string
  payeLe?: string
  motifEchec?: string
}

export interface Lot {
  id: string
  campagneId: string
  semaine: string
  periode: string
  statut: LotStatut
  creeLe: string
  soumisLe?: string
  valideLe?: string
  approuveLe?: string
  /** Confirmation des paiements exécutés hors plateforme. */
  decaisseLe?: string
  motifRejet?: string
  /** Attestation du superviseur : fin des travaux, fiches de présence jointes. */
  attestation?: { le: string; par: string; zoneIds: string[]; fiches: string[]; note?: string }
  /** Fiches de présence transmises par les chefs d’équipe (id des groupes). */
  presences?: string[]
  /** Notes du circuit (renvois motivés, corrections). */
  historique?: { at: string; role: Role; auteur: string; texte: string }[]
}

export interface Evenement {
  id: string
  at: string
  acteurId: string
  role: Role
  action: string
  cible: string
  lien?: string
  pour: Role[]
  lu?: boolean
}

/** Domaine d’un changement important tracé dans le journal d’audit. */
export type AuditCategorie = "parametres" | "paie" | "budget" | "baremes" | "registre" | "affectations" | "campagnes" | "habilitations"

/**
 * Entrée du journal d’audit : changement important, horodaté et attribué, avec la valeur avant/après.
 * Le journal est en ajout seul (aucune modification ni suppression depuis l’interface).
 */
export interface AuditEntry {
  id: string
  at: string
  acteurId: string
  role: Role
  categorie: AuditCategorie
  action: string
  /** Objet concerné (id de lot, de quartier, de barème, matricule…). */
  cible: string
  avant?: string
  apres?: string
  motif?: string
  lien?: string
}

export interface Activite {
  date: string
  campagneId: string
  menages: number
  adresses: number
}

/** Opération saisie hors connexion, en attente de synchronisation. */
export interface OperationHorsLigne {
  id: string
  at: string
  label: string
}

export type FormulaireStatut = "a_valider" | "valide" | "rejete"
export type FormulaireChamp = "chefMenage" | "sexeChef" | "avenue" | "numero" | "tailleMenage" | "telephone" | "typeLogement" | "dateCollecte"

/** Mode de collecte d’un ménage : saisie directe dans l’application, ou fiche papier scannée. */
export type FormulaireSource = "saisie" | "scan"

/**
 * Fiche de recensement d’un ménage, validée par le chef d’équipe avant soumission des données.
 * Collectée soit par saisie directe dans l’application, soit sur papier puis scannée et digitalisée.
 */
export interface Formulaire {
  id: string
  /** Mode de collecte (absent = fiche papier scannée, données antérieures). */
  source?: FormulaireSource
  /** Position GPS relevée au domicile du ménage (saisie directe). */
  position?: { lat: number; lng: number; precision: number }
  agentId: string
  campagneId: string
  zoneId: string
  groupeId: string
  /** Aperçu réduit de l’image scannée (data URL). */
  image?: string
  scanneLe: string
  scannePar: string
  champs: Record<FormulaireChamp, string>
  /** Indice de confiance de la reconnaissance, par champ (0–1) ; 1 partout pour une saisie directe. */
  confiance: Record<FormulaireChamp, number>
  statut: FormulaireStatut
  traiteLe?: string
  traitePar?: string
  note?: string
}
