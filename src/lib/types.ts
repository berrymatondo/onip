export type Role = "dg" | "dga" | "superviseur" | "agent"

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
  budgetUSD: number
  superviseurId: string
  couleur: string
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
  /** Position dans la grille de la carte schématique */
  gx: number
  gy: number
  majLe: string
}

export type Fonction = "recenseur" | "chef_equipe" | "superviseur_zone" | "cartographe"
export type Operateur = "M-Pesa" | "Orange Money" | "Airtel Money" | "Afrimoney"
export type AgentStatut = "actif" | "suspendu" | "sorti"

export interface Agent {
  id: string
  matricule: string
  nom: string
  postnom: string
  prenom: string
  sexe: "M" | "F"
  telephone: string
  operateur: Operateur
  fonction: Fonction
  categorieId: string
  campagneId: string
  groupeId: string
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

export type LotStatut = "brouillon" | "soumis" | "valide_dga" | "approuve_dg" | "decaisse" | "rejete"
export type PaiementStatut = "en_attente" | "paye" | "echec"

export interface Paiement {
  id: string
  lotId: string
  agentId: string
  campagneId: string
  semaine: string
  jours: number
  fiches: number
  base: number
  prime: number
  forfait: number
  retenue: number
  net: number
  operateur: Operateur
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
  decaisseLe?: string
  motifRejet?: string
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

export interface Activite {
  date: string
  campagneId: string
  menages: number
  adresses: number
}
