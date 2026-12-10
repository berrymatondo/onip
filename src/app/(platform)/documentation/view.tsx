"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  ArrowRight, BookOpen, Check, ChevronRight, Compass, FileDown, Flag, HelpCircle, History, Info, Keyboard, Layers, LayoutDashboard, Lightbulb,
  Map as MapIcon, Minus, Network, Printer, Route, Scale, Search, ShieldCheck, UserRound, Users, UsersRound, Wallet, Settings, Smartphone, Landmark, Banknote,
} from "lucide-react"
import { useCurrentUser } from "@/lib/store"
import { CAN, DIRECTION, STAFF } from "@/lib/scope"
import {
  AGENT_STATUT, CAMPAGNE_STATUT, CANAL_ORDER, CANAUX, CATEGORIES, FONCTIONS, LOT_STATUT, MODE_LABEL, OPERATEURS, PAIEMENT_STATUT, ROLES, USERS, ZONE_ORDER, ZONE_STATUT,
} from "@/lib/referentiels"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { PageHeader, Pill } from "@/components/platform/bits"
import { PoweredBy } from "@/components/brand/powered-by"

/* ------------------------------------------------------------------ contenu */

const ROLE_ORDER: Role[] = ["dg", "dga", "dgaf", "superviseur", "chef_equipe", "agent"]
const ALL: Role[] = ROLE_ORDER

const SECTIONS = [
  { id: "presentation", label: "Présentation", icon: Compass },
  { id: "demarrer", label: "Démarrer", icon: Lightbulb },
  { id: "profils", label: "Profils & habilitations", icon: ShieldCheck },
  { id: "organisation", label: "Organisation du terrain", icon: Layers },
  { id: "parcours", label: "Parcours utilisateurs", icon: Route },
  { id: "cycles", label: "Cycles de vie", icon: ArrowRight },
  { id: "interface", label: "Éléments communs", icon: Keyboard },
  { id: "pages", label: "Les pages, une à une", icon: BookOpen },
  { id: "referentiels", label: "Référentiels & calcul de la paie", icon: Scale },
  { id: "glossaire", label: "Glossaire", icon: Info },
  { id: "faq", label: "Questions fréquentes", icon: HelpCircle },
  { id: "limites", label: "Limites de la démonstration", icon: Minus },
]

/** Ce que chaque profil peut faire (en plus de consulter son périmètre). */
const ROLE_DETAIL: Record<Role, { missions: string[]; pages: string[] }> = {
  dg: {
    missions: [
      "Suit l’avancement national et le suivi budgétaire de toutes les campagnes ; filtre la carte et les indicateurs par campagne.",
      "Reçoit les lots validés par la DGA Finances et approuve les montants à payer. Ne crée pas de campagne.",
      "Consulte les barèmes, le registre des agents, le journal d’activité et l’état des interconnexions.",
      "Exporte les rapports pour le comité directeur et les partenaires.",
    ],
    pages: ["Tableau de bord", "Campagnes", "Zones & avancement", "Registre des agents", "Agents en campagne", "Suivi budgétaire", "Paie & paiements", "Catégories & barèmes (lecture)", "Exports", "Interopérabilité", "Journal"],
  },
  dga: {
    missions: [
      "Crée les campagnes à partir du référentiel des communes et quartiers de Kinshasa (une seule campagne active par commune).",
      "Tient le registre central des agents : import du fichier du recrutement, identification (mobile money, pièce, photo, NIN), affectations datées.",
      "Valide les lots soumis par les superviseurs, ou les renvoie avec une note motivant les corrections.",
      "Confie chaque groupe d’agents à un superviseur ; consulte le suivi budgétaire et le journal.",
    ],
    pages: ["Tableau de bord", "Campagnes", "Zones & avancement", "Recensement des ménages", "Registre des agents", "Agents en campagne", "Groupes & équipes", "Suivi budgétaire", "Paie & paiements", "Catégories & barèmes (lecture)", "Exports", "Interopérabilité", "Journal"],
  },
  dgaf: {
    missions: [
      "Alloue le budget de chaque quartier (frais mobile money inclus) et suit, par commune et quartier, le coût prévisionnel, les paiements et le solde.",
      "Définit les barèmes de rémunération et rattache un barème à chaque agent.",
      "Confirme les paiements exécutés hors plateforme par les personnes habilitées : la confirmation alimente le journal et actualise les montants payés.",
      "Reprend les paiements en échec ; reçoit les anomalies signalées par les agents.",
    ],
    pages: ["Tableau de bord", "Campagnes", "Zones & avancement", "Registre des agents", "Agents en campagne", "Suivi budgétaire", "Paie & paiements", "Catégories & barèmes", "Exports", "Interopérabilité", "Journal"],
  },
  superviseur: {
    missions: [
      "Ne voit que les groupes qu’il pilote, leurs agents, leurs zones et leurs paiements.",
      "Affecte les agents du registre à ses campagnes, les retire ou les réaffecte (clôture ou suspension avant réaffectation).",
      "Atteste la fin des travaux dans les zones, joint les fiches de présence transmises par les chefs d’équipe et soumet le lot à la DGA Finances ; corrige et resoumet un lot renvoyé.",
      "Met à jour le statut des zones : en préparation, en cours, terminée.",
    ],
    pages: ["Tableau de bord", "Campagnes", "Zones & avancement", "Recensement des ménages", "Registre des agents", "Agents en campagne", "Groupes & équipes", "Suivi budgétaire", "Paie & paiements", "Exports"],
  },
  chef_equipe: {
    missions: [
      "Encadre son équipe, entre le superviseur et les agents de terrain ; voit les agents et les zones de son équipe.",
      "Valide les fiches de recensement de ses agents — saisies directement dans l’application ou papier scannées — ou les rejette avec un motif : la validation soumet les données.",
      "Transmet chaque semaine la fiche de présence de son équipe au superviseur.",
      "Met à jour l’avancement de ses zones et suit ses propres paiements.",
    ],
    pages: ["Tableau de bord", "Zones & avancement", "Recensement des ménages", "Mon équipe", "Ma fiche agent", "Mes paiements"],
  },
  agent: {
    missions: [
      "Consulte ses zones d’affectation sur la carte de Kinshasa et leur avancement.",
      "Scanne ses formulaires de recensement papier : ils sont digitalisés en formulaires pré-remplis à vérifier, puis validés par le chef d’équipe.",
      "Suit ses paiements et télécharge son relevé ; signale une anomalie.",
      "Peut travailler hors connexion : les saisies sont synchronisées au retour du réseau.",
    ],
    pages: ["Tableau de bord (espace personnel)", "Mes zones", "Recensement des ménages", "Ma fiche agent", "Mes paiements"],
  },
}

const CAN_LABEL: Record<keyof typeof CAN, string> = {
  creerCampagne: "Créer une campagne (le DG ne crée pas de campagne)",
  modifierZone: "Changer le statut d’une zone",
  gererAgents: "Suspendre ou réactiver un agent",
  importerRegistre: "Importer le fichier du recrutement dans le registre",
  affecterAgents: "Affecter, retirer ou réaffecter un agent du registre",
  affecterSuperviseur: "Confier un groupe à un superviseur",
  modifierBaremes: "Modifier les barèmes de paie",
  rattacherBareme: "Rattacher un barème à un agent",
  allouerBudget: "Allouer le budget des quartiers",
  transmettrePresence: "Transmettre la fiche de présence de l’équipe",
  soumettreLot: "Attester la fin des travaux et soumettre un lot",
  validerLot: "Valider un lot de paie (ou le renvoyer avec une note)",
  modifierTaux: "Modifier le taux de change CDF/USD (Paramètres)",
  approuverLot: "Approuver les montants d’un lot",
  confirmerPaiement: "Confirmer les paiements exécutés hors plateforme",
  relancer: "Reprendre un paiement en échec",
  scannerFormulaire: "Recenser un ménage (saisie directe ou scan papier)",
  validerFormulaire: "Valider un formulaire digitalisé",
  exporter: "Exporter rapports et données (Excel, Word, PDF, CSV, JSON)",
}

const PARCOURS: { role: Role; titre: string; etapes: { t: string; d: string; href?: string }[] }[] = [
  {
    role: "dg",
    titre: "Une matinée du Directeur Général",
    etapes: [
      { t: "Ouvrir le tableau de bord", d: "Synthèse nationale ; choisir une campagne filtre la carte et tous les indicateurs.", href: "/tableau-de-bord?as=u-dg" },
      { t: "Contrôler le budget", d: "« Suivi budgétaire » : par commune et par quartier, budget alloué, coût prévisionnel, payé et solde.", href: "/budget?as=u-dg" },
      { t: "Approuver les montants", d: `Les lots « ${LOT_STATUT.valide_finances.label} » ont été validés par la DGA Finances : vérifier le montant et le détail par agent, puis « Approuver les montants ».`, href: "/paie?as=u-dg" },
      { t: "Préparer le comité directeur", d: "Exporter la synthèse de pilotage en PDF ou Excel depuis « Exports & rapports ».", href: "/exports?as=u-dg" },
    ],
  },
  {
    role: "dga",
    titre: "Le pilotage du DGA Technique et opérations",
    etapes: [
      { t: "Importer le registre", d: "« Registre des agents » → « Importer (Excel / CSV) » : fichier du recrutement avec un identifiant unique par agent ; contrôle des doublons, homonymes et numéros mobile money.", href: "/registre?as=u-dga" },
      { t: "Créer une campagne", d: "« Campagnes » → « Nouvelle campagne » : choisir la commune et les quartiers dans le référentiel. Les campagnes existantes de la commune sont signalées avec leur statut ; une campagne active bloque la création.", href: "/campagnes?as=u-dga" },
      { t: "Affecter les agents", d: "Dans le registre, sélectionner les agents puis « Affecter à une campagne » : quartier, équipe, barème, dates. Une affectation active qui chevauche la période bloque l’affectation : la clôturer ou la suspendre d’abord.", href: "/registre?as=u-dga" },
    ],
  },
  {
    role: "dgaf",
    titre: "Le suivi financier de la DGA chargée des Finances",
    etapes: [
      { t: "Valider la paie", d: `Ouvrir chaque lot « ${LOT_STATUT.soumis.label} », vérifier l’attestation et les fiches de présence jointes, puis « Valider le lot » ou le renvoyer avec une note motivée.`, href: "/paie?as=u-dgaf" },
      { t: "Fixer le taux de change", d: "« Paramètres » : saisir le nouveau taux CDF/USD et son motif (ex. taux indicatif BCC). Tous les montants affichés en francs congolais sont recalculés ; l’ancien et le nouveau taux sont inscrits au journal d’audit.", href: "/parametres?as=u-dgaf" },
      { t: "Allouer les budgets", d: "« Suivi budgétaire » : crayon sur un quartier pour ajuster son budget (frais mobile money inclus) ; la commune est consolidée.", href: "/budget?as=u-dgaf" },
      { t: "Rattacher les barèmes", d: "« Catégories & barèmes » pour les montants ; la fiche de chaque agent pour son barème.", href: "/baremes?as=u-dgaf" },
      { t: "Confirmer les paiements", d: `Après l’approbation du DG, les personnes habilitées paient hors plateforme. Sur un lot « ${LOT_STATUT.approuve_dg.label} », « Confirmer les paiements exécutés » : référence de l’ordre et éventuels échecs.`, href: "/paie?as=u-dgaf" },
      { t: "Reprendre les échecs", d: "Onglet « Paiements », filtre « Échec » → reprise ligne par ligne ou en bloc." },
    ],
  },
  {
    role: "superviseur",
    titre: "La semaine d’un superviseur",
    etapes: [
      { t: "Consulter son tableau de bord", d: "Il ne voit que ses groupes : leurs zones, leurs agents et leurs paiements.", href: "/tableau-de-bord?as=u-sup2" },
      { t: "Mettre à jour les zones", d: "Faire passer une zone de « En préparation » à « En cours » puis « Terminée ».", href: "/zones?as=u-sup2" },
      { t: "Attester et soumettre", d: "Sur un lot « À attester » : cocher les zones terminées, joindre les fiches de présence reçues des chefs d’équipe, attester et soumettre à la DGA Finances.", href: "/paie?as=u-sup2" },
      { t: "Corriger un lot renvoyé", d: "Un lot « Renvoyé pour correction » affiche la note de la DGA Finances ; décrire les corrections et soumettre à nouveau." },
    ],
  },
  {
    role: "chef_equipe",
    titre: "Le rôle du chef d’équipe",
    etapes: [
      { t: "Valider les fiches de recensement", d: "« Recensement » : ouvrir chaque fiche (saisie directe ou scan), comparer avec le scan le cas échéant, corriger les champs signalés, puis « Valider et soumettre » (ou rejeter avec un motif).", href: "/formulaires?as=u-ag2" },
      { t: "Transmettre la fiche de présence", d: "« Mes paiements » → « Fiches de présence » : transmettre la fiche de l’équipe au superviseur pour le lot de la semaine.", href: "/paie?as=u-ag2" },
      { t: "Suivre son équipe", d: "« Mon équipe » et « Zones & avancement » : agents, synchronisations, avancement des zones.", href: "/agents?as=u-ag2" },
    ],
  },
  {
    role: "agent",
    titre: "Le quotidien d’un agent terrain",
    etapes: [
      { t: "Ouvrir son espace personnel", d: "Fiches validées, jours prestés, total perçu et montant en attente.", href: "/tableau-de-bord?as=u-ag1" },
      { t: "Recenser un ménage", d: "« Recensement » → « Recenser un ménage » : saisie de la fiche auprès du ménage, relevé GPS du domicile (facultatif), envoi au chef d’équipe ; « Envoyer et recenser le suivant » enchaîne les ménages de la même avenue. Fonctionne hors connexion.", href: "/formulaires?as=u-ag1" },
      { t: "Scanner une fiche papier", d: "« Recensement » → « Scanner une fiche papier » : photo de la fiche, lecture automatique gratuite (OCR dans le navigateur), vérification des champs signalés, envoi au chef d’équipe.", href: "/formulaires?as=u-ag1" },
      { t: "Suivre son paiement", d: "« Mes paiements » montre l’étape du lot en cours (attestation, validation, approbation, paiement, confirmation) et l’historique.", href: "/paie?as=u-ag1" },
      { t: "Signaler une anomalie", d: "Dans « Ma fiche agent », bouton de signalement sur un paiement.", href: "/ma-fiche?as=u-ag1" },
    ],
  },
]

type PageDoc = {
  route: string
  titre: string
  icon: React.ElementType
  acces: Role[]
  objectif: string
  contenu: string[]
  actions?: string[]
  url?: string[]
  variantes?: string[]
  lien?: string
}

const PAGES: PageDoc[] = [
  {
    route: "/",
    titre: "Accueil (page publique)",
    icon: Compass,
    acces: ALL,
    objectif: "Présenter la plateforme et ouvrir la démonstration.",
    contenu: [
      "Bandeau : promesse (« Chaque campagne d’adressage, pilotée zone par zone »), aperçu animé d’une campagne en temps réel, chiffres clés (3 statuts de zone, 5 profils, 5 formats d’export).",
      "« Trois composants, un outil » : tableau de bord par campagne, gestion des agents, paie des agents.",
      "« Un circuit de paie lisible et contrôlé » : les cinq étapes d’un lot hebdomadaire (superviseur, DGA, DGA chargée des Finances, DG, décaissement).",
      "« Démonstration interactive » : une carte par profil pour entrer directement avec ce profil.",
      "« Gouvernance et traçabilité » : contrôle d’accès, séparation des tâches, journal, exports, interopérabilité.",
    ],
    actions: ["« Explorer la plateforme » ou « Accéder » : descend jusqu’aux cartes de profils ; cliquer un profil ouvre la plateforme avec ce profil.", "Bouton final « Ouvrir le dashboard » : ouvre le tableau de bord avec le profil DGA.", "Bouton soleil / lune : thème clair ou sombre.", "Pied de page : mention « Powered by Emergence RDC »."],
    lien: "/",
  },
  {
    route: "/tableau-de-bord",
    titre: "Tableau de bord",
    icon: LayoutDashboard,
    acces: ALL,
    objectif: "Donner en un écran l’état de toutes les campagnes du périmètre et ce qui demande une action.",
    variantes: ["DG, DGA, DGA chargée des Finances et superviseur : tableau de bord de pilotage (ci-dessous).", "Agent : espace personnel (activité, zones, équipe, derniers paiements)."],
    contenu: [
      "Bandeau d’accueil : date, salutation, rappel du périmètre, zones en cours, agents sur le terrain et reste à payer ; bouton doré « N lots à traiter » (ou « Paie des agents ») et bouton « Campagnes ».",
      "Sélecteur de campagne (pastilles) : « Toutes les campagnes » ou une campagne précise ; tous les blocs se recalculent.",
      "Quatre indicateurs cliquables : zones terminées (sur le total, en cours, en préparation), ménages recensés (et % de l’objectif), agents sur le terrain (et nombre sans synchronisation depuis plus de 24 h), payé aux agents (et reste à payer).",
      "Activité d’adressage : courbe des ménages recensés par jour, à partir des fiches synchronisées depuis les tablettes.",
      "Statut des zones : % de zones terminées, barre de répartition, trois compteurs (chacun ouvre « Zones » filtré sur ce statut) et les quatre zones en cours les plus avancées.",
      "Avancement par campagne : tableau statut, zones, couverture des ménages, agents actifs, payé, reste à payer ; chaque ligne ouvre la fiche campagne.",
      "Paie hebdomadaire des agents : barres payé / reste à payer par semaine.",
      "Exécution des paiements : anneau du % versé, masse totale, montant en attente de validation, montant en échec, puis répartition par mode de règlement : mobile money (détail par opérateur), virement bancaire, espèces.",
      "Actions en attente : les lots qui attendent votre décision (selon votre profil), avec montant et statut.",
      "Points de vigilance : agents sans synchronisation > 24 h, paiements en échec, zones en cours sous 35 % de couverture, campagnes planifiées ; chaque alerte ouvre la liste correspondante.",
      "Activité récente : derniers événements qui vous concernent ; lien vers le journal pour la Direction.",
    ],
    actions: ["Espace agent : « Mes paiements », zones d’affectation avec leur couverture, équipement (tablette, synchronisation, mode de règlement, superviseur), membres de l’équipe et chef d’équipe, cinq derniers paiements."],
    lien: "/tableau-de-bord",
  },
  {
    route: "/campagnes",
    titre: "Campagnes",
    icon: Flag,
    acces: STAFF,
    objectif: "Lister les campagnes d’adressage du périmètre et en créer de nouvelles.",
    contenu: [
      "Filtres par statut avec compteurs : toutes, en cours, planifiées, clôturées.",
      "Une carte par campagne : code (ex. ADR-KIN-02), nom, entité et province, statut, répartition des zones (terminées / total), couverture des ménages, agents actifs, montant payé et reste à payer, période avec barre du temps écoulé, superviseur principal.",
    ],
    actions: [
      "« Nouvelle campagne » (DGA Technique) : entité, niveau (commune, ville, territoire, province), province, superviseur, dates, objectif de ménages, budget et quartiers séparés par des virgules. Le code est généré automatiquement ; la campagne est « Planifiée », chaque zone « En préparation », trois équipes (A, B, C) sont créées.",
      "« Exporter » : synthèse des campagnes (zones par statut, ménages, agents, budget, payé, reste).",
      "Cliquer une carte : ouvre la fiche campagne.",
    ],
    lien: "/campagnes",
  },
  {
    route: "/campagnes/[id]",
    titre: "Fiche campagne",
    icon: Flag,
    acces: STAFF,
    objectif: "Tout savoir et agir sur une campagne : zones, personnes, paie.",
    contenu: [
      "En-tête : code, statut, entité, province, superviseur, dates, jour courant (J22/62) ou compte à rebours (J-19) pour une campagne planifiée.",
      "Indicateurs : zones terminées, ménages recensés (couverture, adresses attribuées), agents actifs (personnes mobilisées, équipes), budget consommé.",
      "Onglet « Vue d’ensemble » : carte des zones avec bascule « Carte réelle » (Leaflet, OpenStreetMap) / « Schéma » (une tuile par zone, remplissage = couverture) ; un clic sur une zone ouvre son panneau. Puis activité quotidienne et équipes avec superviseur, chef d’équipe et zones affectées.",
      "Onglet « Zones » : tableau Kanban à trois colonnes (en préparation, en cours, terminée).",
      "Onglet « Personnes » : agents et encadrement de la campagne (fonction, équipe, mode de règlement, fiches, jours, statut).",
      "Onglet « Paie » : paie hebdomadaire de la campagne et liste de ses lots avec leur étape (attestation → validation DGA → visa DGA chargée des Finances → approbation DG → décaissement).",
      "Panneau latéral d’une zone : statut, couverture, ménages, adresses, équipe et agents de l’équipe, changement de statut.",
    ],
    actions: ["Boutons « ← » et « → » sur les cartes Kanban, ou boutons du panneau de zone : changer le statut (DGA Technique, superviseur). La Direction est notifiée.", "Exports des zones et des personnes de la campagne."],
    url: ["?zone=<id> ouvre directement le panneau d’une zone (onglet Zones)."],
    lien: "/campagnes/c-kin02",
  },
  {
    route: "/zones",
    titre: "Zones & avancement (Mes zones pour l’agent)",
    icon: MapIcon,
    acces: ALL,
    objectif: "Suivre chaque zone selon les trois états définis par la Direction générale.",
    variantes: ["Direction et superviseur : toutes les zones du périmètre, statut modifiable dans le tableau et sur la carte ; la carte affiche une campagne à la fois (sélecteur au-dessus de la carte).", "Agent : uniquement les zones de son équipe, en lecture ; sur la carte, les zones de son équipe sont mises en avant."],
    contenu: [
      "Quatre compteurs cliquables : toutes, en préparation, en cours, terminée (ils filtrent la liste).",
      "Recherche par quartier et choix de la campagne.",
      "Tableau : zone et dernière mise à jour, campagne, équipe, couverture (barre et ménages / objectif), adresses attribuées, statut.",
      "Carte réelle (bibliothèque libre Leaflet, fond OpenStreetMap), pour tous les profils. Direction et superviseur : toutes les zones de la campagne choisie, colorées par statut. Agent : zones de son équipe en couleur pleine avec leur nom, autres zones de la commune en pointillés.",
      "Bouton « Masquer la carte » / « Afficher la carte » : le choix est mémorisé d’une visite à l’autre et vaut aussi pour la fiche campagne.",
      "Outils de la carte : zoom (molette, + / −, pincement), recherche d’un quartier, choix du fond (plan OpenStreetMap, humanitaire, topographique — fonds libres et gratuits), recentrage, géolocalisation, plein écran (Échap pour sortir), filtres par statut dans la légende, affichage ou non des autres zones, échelle.",
      "Clic sur une zone de la carte : fiche avec statut, couverture, ménages, adresses et date de mise à jour (et changement de statut pour le DGA Technique et le superviseur) ; la ligne correspondante est surlignée dans le tableau.",
      "Clic sur le nom d’une zone dans le tableau : la page remonte à la carte, qui bascule sur la bonne campagne et se centre sur la zone.",
    ],
    actions: ["Liste déroulante de statut sur chaque ligne (DGA Technique, superviseur).", "« Exporter » : avancement des zones (Direction, superviseur)."],
    url: ["?statut=preparation | en_cours | terminee pré-filtre la liste."],
    lien: "/zones",
  },
  {
    route: "/agents",
    titre: "Agents",
    icon: Users,
    acces: STAFF,
    objectif: "Registre des personnes temporaires recrutées pour les opérations.",
    contenu: [
      "Indicateurs : personnes mobilisées, agents actifs, taux de féminisation, agents sans synchronisation > 24 h.",
      "Filtres : recherche (nom, matricule, téléphone), campagne, fonction, statut, et bascule « sans synchronisation ».",
      "Tableau : agent et matricule, fonction, campagne et équipe, mode de règlement (opérateur mobile money, banque ou caisse) et téléphone, fiches validées, dernière synchronisation de la tablette, statut ; chaque ligne ouvre la fiche de l’agent.",
    ],
    actions: [
      "« Enregistrer un agent » (DGA Technique, superviseur) : prénom, postnom, nom, sexe, téléphone, opérateur mobile, mode de règlement (mobile money, virement bancaire avec banque et numéro de compte, ou espèces à la caisse de campagne), fonction, campagne et équipe. Le matricule, la tablette et la catégorie de paie sont attribués automatiquement.",
      "« Exporter » : registre complet des agents.",
    ],
    url: ["?filtre=sync affiche seulement les agents des campagnes en cours sans synchronisation depuis plus de 24 h."],
    lien: "/agents",
  },
  {
    route: "/agents/[id]",
    titre: "Fiche agent",
    icon: UserRound,
    acces: STAFF,
    objectif: "Dossier individuel d’un agent : identité, affectation, équipement, productivité, paie.",
    contenu: [
      "En-tête : initiales, matricule, statut, nom complet, fonction, équipe, campagne.",
      "Indicateurs : fiches validées (et moyenne par jour), jours prestés (et date de recrutement), total perçu (en $US et en francs congolais), reste à payer.",
      "Fiche de l’agent : sexe, niveau d’études, commune de résidence, superviseur (celui du groupe), tablette, dernière synchronisation.",
      "Paiement : mode de règlement (mobile money, banque et compte masqué, ou caisse de retrait), opérateur mobile, téléphone, catégorie de barème et montant.",
      "Équipe : autres membres et chef d’équipe.",
      "Cartographie des zones d’affectation : même carte interactive que « Mes zones » ; le DGA Technique et le superviseur peuvent changer le statut d’une zone depuis la fiche de zone.",
      "Historique des paiements : semaine, jours, fiches, base, prime, forfait, retenue, net, statut, référence de règlement (opérateur, virement ou bordereau de caisse).",
    ],
    actions: ["« Suspendre » / « Réactiver » (DGA Technique, superviseur).", "Exporter le relevé de paiements de l’agent."],
    lien: "/agents/AG-0029",
  },
  {
    route: "/groupes",
    titre: "Groupes & équipes",
    icon: UsersRound,
    acces: STAFF,
    objectif: "Voir chaque groupe d’agents, son superviseur, son chef d’équipe, ses zones et sa paie.",
    contenu: [
      "Filtres : campagne (pastilles) et superviseur.",
      "Une carte par groupe : nom, effectif, superviseur, chef d’équipe, zones affectées avec leur avancement, fiches validées, payé, reste à payer, composition par fonction.",
    ],
    actions: ["Liste déroulante « Superviseur » sur chaque carte (DGA Technique) : confier le groupe à un autre superviseur. Le changement est inscrit au journal.", "« Exporter » : groupes, superviseurs, chefs, effectifs, zones, paie."],
    lien: "/groupes",
  },
  {
    route: "/ma-fiche",
    titre: "Ma fiche agent",
    icon: UserRound,
    acces: ["agent"],
    objectif: "La fiche agent, vue par l’agent lui-même.",
    contenu: ["Mêmes blocs que la fiche agent (identité, indicateurs, équipe, carte des zones, historique des paiements), sans les actions de gestion."],
    actions: ["Signaler une anomalie sur un paiement : le message est transmis au superviseur et à la DGA chargée des Finances.", "Exporter son relevé de paiements."],
    lien: "/ma-fiche",
  },
  {
    route: "/paie",
    titre: "Paie & paiements (Mes paiements pour l’agent)",
    icon: Wallet,
    acces: ALL,
    objectif: "Faire avancer les lots de paie hebdomadaires et suivre chaque paiement, quel que soit son mode de règlement : mobile money, virement bancaire ou espèces.",
    variantes: ["Direction et superviseur : circuit des lots et registre des paiements.", "Agent : ses paiements, l’étape du lot en cours, le mode de règlement de chaque semaine et son relevé."],
    contenu: [
      "Indicateurs : total payé (et en francs congolais), reste à payer (dont montant en circuit de validation), lots en circuit (dont ceux qui attendent votre action), paiements en échec.",
      "Onglet « Lots de paie » : à gauche, la liste des lots (ceux qui attendent votre action en premier, signalés par un point doré) ; à droite, le lot sélectionné : montant total, nombre d’agents, frise des six étapes, motif de renvoi éventuel, totaux base / primes / forfaits / retenues, répartition par mode de règlement (mobile money, banque, espèces), puis le détail par agent avec son mode de règlement.",
      "Onglet « Paiements » : recherche (agent, matricule, téléphone, banque, référence), campagne, mode de règlement, statut (tous, payé, en attente, échec), total filtré ; 120 lignes affichées, l’export contient tout.",
      "Onglet « Analyse » : masse salariale hebdomadaire et montants par mode de règlement (avec le détail par opérateur mobile money).",
      "Historique : chaque paiement garde le mode utilisé à la date du règlement. Exemple : la première semaine d’une campagne, des agents dont le portefeuille mobile n’était pas encore vérifié ont été payés en espèces.",
    ],
    actions: [
      `Chef d’équipe : « Transmettre la fiche de présence » de son équipe pour un lot « ${LOT_STATUT.brouillon.label} ».`,
      `Superviseur : « Attester la fin des travaux et soumettre » (zones terminées + fiches de présence jointes) sur un lot « ${LOT_STATUT.brouillon.label} » ou « ${LOT_STATUT.rejete.label} ».`,
      `DGA Finances : « Valider le lot » ou « Renvoyer au superviseur » avec une note motivant les corrections, sur un lot « ${LOT_STATUT.soumis.label} ».`,
      `DG : « Approuver les montants » sur un lot « ${LOT_STATUT.valide_finances.label} ».`,
      `DGA chargée des Finances : après le paiement hors plateforme, « Confirmer les paiements exécutés » sur un lot « ${LOT_STATUT.approuve_dg.label} » (référence, échecs éventuels). La confirmation alimente le journal et le suivi budgétaire.`,
      "DGA chargée des Finances : reprendre un paiement en échec.",
      "« Exporter » (registre filtré) et « Exporter le lot » (état de paie du lot).",
    ],
    url: ["?lot=<id> ouvre un lot.", "?statut=echec ouvre l’onglet Paiements filtré sur les échecs."],
    lien: "/paie",
  },
  {
    route: "/baremes",
    titre: "Catégories & barèmes",
    icon: Scale,
    acces: DIRECTION,
    objectif: "Définir les montants utilisés pour calculer automatiquement la paie.",
    contenu: [
      "Tableau des catégories : code, libellé, fonction concernée, mode (par jour presté, par fiche, par semaine), montant, description et nombre de bénéficiaires.",
      "Simulateur de paie : choisir une fonction, des jours prestés et des fiches validées pour obtenir base, prime de performance, forfait communication et net à payer ; masse hebdomadaire estimée pour 6 jours.",
    ],
    actions: ["« Modifier » un montant (DGA chargée des Finances uniquement ; le DG et le DGA consultent). Le changement est inscrit au journal et notifié au DG et à le DGA."],
    lien: "/baremes",
  },
  {
    route: "/registre",
    titre: "Registre des agents",
    icon: Users,
    acces: STAFF,
    objectif: "Tenir un registre central des agents, distinct des campagnes, et affecter les agents sans recréer leur fiche.",
    contenu: [
      "Indicateurs : agents au registre, affectations actives, agents disponibles, homonymes et identifications à compléter.",
      "Liste filtrable (disponibles, affectés, suspendus, homonymes, à compléter) avec, pour chaque agent : identifiant ONIP permanent, identifiant du recrutement, mobile money, pièce d’identité, NIN, fonction, barème et affectation courante.",
      "Import Excel (.xlsx) ou CSV du département chargé du recrutement : correspondance automatique des colonnes, aperçu ligne par ligne, rejet des lignes incomplètes et des identifiants en double, signalement des homonymes et des numéros mobile money déjà utilisés (unicité à valider).",
    ],
    actions: [
      "« Importer (Excel / CSV) » (DGA Technique) ; « Modèle d’import » pour le fichier type.",
      "Sélectionner des agents → « Affecter à une campagne » (DGA Technique, superviseur) : quartier, équipe, fonction, barème, dates. Une affectation active qui chevauche la période est refusée : la clôturer ou la suspendre d’abord depuis la fiche de l’agent.",
      "Fiche agent : compléter l’identification (mobile money, pièce, photo, NIN), rattacher un barème, suspendre, clôturer/retirer ou réaffecter.",
    ],
    lien: "/registre",
  },
  {
    route: "/budget",
    titre: "Suivi budgétaire",
    icon: Wallet,
    acces: STAFF,
    objectif: "Suivre, par commune et par quartier, le budget alloué, le coût prévisionnel des agents, les paiements réalisés et le solde disponible.",
    contenu: [
      "Coût prévisionnel = somme des barèmes journaliers × durées d’affectation.",
      "Payé = paiements confirmés, frais mobile money compris ; solde disponible = budget alloué − montant payé.",
      "Les quartiers sont consolidés par commune ; les quartiers dont le coût prévisionnel dépasse le budget sont signalés.",
    ],
    actions: ["Filtre par campagne ; export Excel, Word, PDF, CSV ou JSON.", "Crayon sur un quartier : ajuster le budget alloué (DGA chargée des Finances)."],
    lien: "/budget",
  },
  {
    route: "/formulaires",
    titre: "Recensement des ménages",
    icon: FileDown,
    acces: ["dga", "superviseur", "chef_equipe", "agent"],
    objectif: "Recenser les ménages directement dans l’application ou sur fiche papier scannée, puis faire valider chaque fiche par le chef d’équipe.",
    contenu: [
      "Saisie directe : l’agent remplit la fiche auprès du ménage (chef de ménage, adresse, taille, téléphone, logement, date) et peut relever la position GPS du domicile. Des contrôles bloquent les fiches incomplètes ou incohérentes (taille 1 à 40, date non future…).",
      "Fiche papier : l’agent (ou le chef d’équipe) photographie la fiche ; un OCR gratuit exécuté dans le navigateur pré-remplit le formulaire, avec un indice de confiance par champ. Les champs sous le seuil sont surlignés pour vérification.",
      "Les deux modes sont distingués sur chaque fiche (« Saisie directe » / « Papier scanné ») et filtrables.",
      "Le chef d’équipe compare le scan et le formulaire, corrige si besoin, puis valide : le ménage est ajouté à l’avancement de la zone et aux fiches de l’agent. Il peut aussi rejeter avec un motif.",
      "Fonctionne hors connexion : le formulaire est conservé sur l’appareil et synchronisé au retour du réseau.",
    ],
    actions: ["« Recenser un ménage » et « Scanner une fiche papier » (agent, chef d’équipe).", "« Valider et soumettre » ou « Rejeter » (chef d’équipe)."],
    lien: "/formulaires",
  },
  {
    route: "/exports",
    titre: "Exports & rapports",
    icon: FileDown,
    acces: STAFF,
    objectif: "Sortir toutes les données de pilotage pour la Direction, les partenaires et les autres outils de l’ONIP.",
    contenu: [
      "Choix de la campagne (ou toutes).",
      "Huit jeux de données : synthèse de pilotage, avancement des zones, registre des agents, groupes d’agents, paiements des agents, lots de paie, catégories de paiement, journal d’activité. Le nombre de lignes est affiché.",
    ],
    actions: ["Cinq formats par jeu : Excel (feuille « Synthèse » avec indicateurs et graphiques + feuille « Données » filtrable), Word (rapport mis en page), PDF (rapport imprimable), CSV et JSON (données brutes).", "Chaque rapport Excel, Word ou PDF contient : bandeau ONIP, auteur et date, indicateurs clés calculés automatiquement, graphiques en couleurs (répartition par statut, montants par semaine, par mode de règlement, par campagne…), tableau détaillé avec statuts colorés et ligne de totaux, pagination et signature « Powered by Emergence RDC »."],
    lien: "/exports",
  },
  {
    route: "/interoperabilite",
    titre: "Interopérabilité",
    icon: Network,
    acces: DIRECTION,
    objectif: "Montrer comment la plateforme consolide les outils existants de l’ONIP sans double saisie.",
    contenu: [
      "Schéma d’architecture : systèmes ONIP et partenaires → plateforme de pilotage (entrepôt consolidé, matricule unique, journal d’audit, habilitations) → sorties (opérateurs mobile money, banques, comité directeur, SI de l’ONIP, agents).",
      "Connecteurs : application terrain, repérage et cartographie, SI RH, parc de tablettes, connectivité FDSU, banques partenaires, caisses de campagne, agrégateur mobile money ; pour chacun le sens, le protocole, les données, l’état (opérationnel, partiel, à raccorder) et le dernier échange.",
      "Principes : aucune double saisie, souveraineté des données, identifiants stables, formats ouverts.",
    ],
    actions: ["« Synchroniser maintenant » sur un connecteur (simulation, inscrite au journal)."],
    lien: "/interoperabilite",
  },
  {
    route: "/journal",
    titre: "Journal d’activité",
    icon: History,
    acces: DIRECTION,
    objectif: "Tracer chaque opération : qui a fait quoi, quand.",
    contenu: [
      "Recherche dans les actions et les auteurs ; filtre par profil (tous, DG, DGA Technique et opérations, DGA chargée des Finances, superviseur, chef d’équipe, agent).",
      "Événements regroupés par jour : heure, profil, action, auteur, ancienneté ; un lien ouvre l’écran concerné.",
    ],
    actions: ["« Exporter » le journal (date, rôle, auteur, action, cible)."],
    lien: "/journal",
  },
  {
    route: "/parametres",
    titre: "Paramètres",
    icon: Settings,
    acces: DIRECTION,
    objectif: "Fixer le taux de change CDF/USD et choisir la devise d’affichage.",
    contenu: [
      "Taux en vigueur (1 USD = … CDF), auteur et motif du dernier changement, exemple de conversion.",
      "DGA chargée des Finances : saisie du nouveau taux et du motif ; un écart de plus de 10 % demande une confirmation. Les autres profils de la Direction le consultent en lecture seule.",
      "Devise d’affichage (USD ou CDF) : préférence de l’appareil, appliquée à toutes les pages, tableaux et graphiques ; également disponible dans l’en-tête (bouton « USD / CDF »).",
      "Historique des taux, extrait du journal d’audit. Les montants restent enregistrés et saisis en dollars ; les exports de données restent en USD.",
    ],
    actions: ["« Enregistrer le taux » (DGA chargée des Finances).", "Choix de la devise d’affichage."],
    lien: "/parametres",
  },
  {
    route: "/audit",
    titre: "Journal d’audit",
    icon: ShieldCheck,
    acces: DIRECTION,
    objectif: "Garder la trace des changements importants, avec la valeur avant et après.",
    contenu: [
      "Domaines tracés : taux de change, circuit de paie (attestation, validation, renvoi, approbation, confirmation, reprises), budgets des quartiers, barèmes, registre (imports, statut, identifiants dont le numéro mobile money), affectations, campagnes, superviseurs des groupes.",
      "Chaque entrée : domaine, changement, auteur et profil, valeur avant → après, motif, date ; un lien ouvre l’écran concerné.",
      "Journal en ajout seul : aucune entrée ne peut être modifiée ni supprimée depuis l’interface.",
    ],
    actions: ["Recherche, filtres par domaine et par auteur.", "« Exporter » le journal d’audit (Excel, Word, PDF, CSV, JSON)."],
    lien: "/audit",
  },
  {
    route: "/documentation",
    titre: "Documentation",
    icon: BookOpen,
    acces: ALL,
    objectif: "Cette page : mode d’emploi complet de la plateforme.",
    contenu: ["Sommaire fixe, recherche dans les pages, liens « Ouvrir » vers chaque écran, impression ou enregistrement en PDF."],
    lien: "/documentation",
  },
]

const GLOSSAIRE: [string, string][] = [
  ["Campagne d’adressage", "Opération qui couvre une entité (commune, ville, territoire ou province) et la découpe en zones. Identifiée par un code (ex. ADR-KIN-02)."],
  ["Zone", "Quartier ou secteur d’une campagne, affecté à un groupe. Elle a un objectif de ménages et l’un des trois statuts."],
  ["Groupe / équipe", "Ensemble d’agents d’une campagne, piloté par un superviseur et animé par un chef d’équipe."],
  ["Superviseur", "Profil qui pilote un ou plusieurs groupes : statut des zones, présences, attestation de la paie."],
  ["Chef d’équipe", "Agent désigné au sein d’un groupe pour encadrer 6 à 10 recenseurs."],
  ["Fiche validée", "Fiche d’adressage et de composition du ménage saisie sur tablette et validée."],
  ["Couverture", "Ménages recensés divisés par l’objectif de ménages de la zone ou de la campagne."],
  ["Synchronisation", "Envoi des fiches de la tablette vers les serveurs. Au-delà de 24 h sans synchronisation, l’agent est signalé."],
  ["Lot de paie", "Ensemble des paiements d’une campagne pour une semaine (S47…). Circuit : attestation (superviseur) → validation (DGA Finances) → approbation des montants (DG) → paiement hors plateforme → confirmation."],
  ["Attestation", "Le superviseur atteste la fin des travaux dans les zones et joint les fiches de présence transmises par les chefs d’équipe."],
  ["Confirmation de paiement", "Enregistrement, par la DGA chargée des Finances, des paiements exécutés hors plateforme par les personnes habilitées de l’ONIP ; alimente le journal et les montants payés."],
  ["Registre central", "Fichier unique des agents, distinct des campagnes, alimenté par import du fichier du recrutement. Chaque agent garde un identifiant ONIP permanent."],
  ["Affectation", "Rattachement daté d’un agent du registre à une campagne (quartier, équipe, fonction, barème). Une seule affectation active à la fois : clôture ou suspension avant réaffectation."],
  ["Homonyme", "Agents de même nom ; distingués par l’identifiant du recrutement, complété par le numéro mobile money, la pièce d’identité, la photo et le NIN."],
  ["Coût prévisionnel", "Somme des barèmes journaliers multipliés par les durées d’affectation."],
  ["Solde disponible", "Budget alloué (frais mobile money inclus) moins le montant payé ; consolidé des quartiers vers la commune."],
  ["Formulaire papier", "Fiche de recensement remplie à la main, scannée puis digitalisée en formulaire pré-rempli ; le chef d’équipe la valide avant soumission des données."],
  ["Hors connexion", "Les écrans consultés restent disponibles et les saisies sont conservées sur l’appareil, puis synchronisées au retour du réseau."],
  ["Mode de règlement", "Canal de paiement d’un agent : mobile money (M-Pesa, Orange Money, Airtel Money, Afrimoney), virement bancaire ou espèces à la caisse de campagne contre bordereau signé."],
  ["Bordereau de caisse", "Pièce signée par l’agent lors d’une remise en espèces ; sa référence (BRD-…) tient lieu de preuve de paiement."],
  ["Reste à payer", "Montants non encore versés : lots en circuit et paiements en échec."],
  ["FDSU", "Fonds de Développement du Service Universel : connectivité des zones non desservies."],
  ["Périmètre", "Données qu’un profil a le droit de voir (national, ses groupes, son espace personnel)."],
]

const FAQ: [string, string][] = [
  ["Pourquoi je ne vois pas certaines pages ?", "Le menu n’affiche que les pages de votre profil. Un agent, par exemple, n’a pas accès aux campagnes ni au registre des agents."],
  ["Comment tester un autre profil ?", "Cliquez sur votre nom en haut à droite et choisissez un autre profil, ou ajoutez ?as=u-dg, ?as=u-dga, ?as=u-dgaf, ?as=u-sup1, ?as=u-sup2, ?as=u-ag2 (chef d’équipe) ou ?as=u-ag1 (agent) à l’adresse."],
  ["J’ai fait des essais, comment revenir aux données de départ ?", "Bouton ↺ dans l’en-tête : « Réinitialiser les données de démonstration »."],
  ["Le DGA peut-il approuver un lot à la place du DG ?", "Non. Celui qui atteste ne valide pas, celui qui valide n’approuve pas, et la confirmation des paiements est réservée aux personnes habilitées : chaque étape du circuit est réservée à un profil (superviseur, DGA, DG, DGA chargée des Finances)."],
  ["Peut-on affecter un agent à deux campagnes en même temps ?", "Non. Si les dates d’une nouvelle affectation chevauchent une affectation active, elle est refusée : clôturer ou suspendre d’abord l’affectation en cours. La fiche du registre n’est jamais recréée."],
  ["Que faire sans connexion ?", "Continuer à travailler : l’indicateur de connexion passe « Hors ligne » et compte les opérations en attente, synchronisées automatiquement au retour du réseau. En connexion faible, activez le « Mode économe »."],
  ["Comment un agent est-il payé ?", "Selon son mode de règlement : mobile money, virement bancaire ou espèces à la caisse de campagne. Le mode est indiqué sur sa fiche et, pour chaque paiement, dans l’historique ; il peut changer d’une semaine à l’autre."],
  ["Que se passe-t-il quand un lot est renvoyé ?", "Il passe « Renvoyé pour correction » avec la note de la DGA Finances, revient au superviseur, qui décrit ses corrections et le soumet à nouveau."],
  ["Un paiement est en échec, que faire ?", "La DGA chargée des Finances le relance depuis « Paie & paiements » (ligne par ligne ou « Relancer tout ») après correction du numéro, du compte bancaire ou nouvelle convocation en caisse. L’agent voit « À relancer » et peut contacter son superviseur."],
  ["La carte ne s’affiche pas ou reste grise.", "Les fonds de carte (OpenStreetMap) se chargent depuis internet : vérifiez la connexion. Le reste de la page fonctionne sans."],
  ["Les positions des quartiers sur la carte sont-elles exactes ?", "Elles sont approximatives et représentées par des cercles. Les limites officielles des quartiers (GeoJSON) pourront les remplacer."],
  ["Comment imprimer cette documentation ?", "Bouton « Imprimer / PDF » en haut de la page, puis « Enregistrer au format PDF » dans la fenêtre d’impression."],
]

/* ------------------------------------------------------------------ composants */

function RoleBadges({ roles }: { roles: Role[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {ROLE_ORDER.map((r) => (
        <span
          key={r}
          className={cn(
            "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
            roles.includes(r) ? "bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep" : "bg-muted text-muted-foreground/50 line-through"
          )}
        >
          {ROLES[r].short}
        </span>
      ))}
    </span>
  )
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  const S = SECTIONS.find((s) => s.id === id)
  const Icon = S?.icon ?? BookOpen
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-xl font-bold md:text-2xl">{title}</h2>
          {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function Bullets({ items, icon: Icon = ChevronRight }: { items: string[]; icon?: React.ElementType }) {
  return (
    <ul className="space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2 text-sm leading-relaxed">
          <Icon className="mt-1 size-3.5 shrink-0 text-brand-azure" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function Flow({ steps }: { steps: { t: string; s: string; tone?: string }[] }) {
  return (
    <ol className="flex flex-col gap-2 md:flex-row md:items-stretch">
      {steps.map((st, i) => (
        <li key={st.t} className="flex flex-1 items-center gap-2">
          <div className="flex-1 rounded-xl border bg-card p-3">
            <div className="flex items-center gap-2">
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white", st.tone ?? "bg-brand-azure")}>{i + 1}</span>
              <span className="text-sm font-semibold">{st.t}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{st.s}</p>
          </div>
          {i < steps.length - 1 && <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground md:block" />}
        </li>
      ))}
    </ol>
  )
}

/* ------------------------------------------------------------------ page */

export default function View() {
  const user = useCurrentUser()
  const [q, setQ] = useState("")
  const [active, setActive] = useState("presentation")

  // Sommaire : section visible
  useEffect(() => {
    const onScroll = () => {
      let cur = SECTIONS[0].id
      for (const s of SECTIONS) {
        const n = document.getElementById(s.id)
        if (n && n.getBoundingClientRect().top <= 160) cur = s.id
      }
      setActive(cur)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const pages = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return PAGES
    return PAGES.filter((p) => [p.titre, p.route, p.objectif, ...p.contenu, ...(p.actions ?? []), ...(p.variantes ?? []), ...(p.url ?? [])].join(" ").toLowerCase().includes(s))
  }, [q])

  return (
    <>
      <PageHeader
        eyebrow="Aide"
        title="Documentation de la plateforme"
        description="Mode d’emploi complet : profils et habilitations, parcours de chaque utilisateur, cycles de vie d’une campagne et d’un lot de paie, et description détaillée de chaque page."
        actions={
          <Button variant="outline" className="no-print rounded-xl" onClick={() => window.print()}>
            <Printer /> Imprimer / PDF
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[240px_1fr]">
        {/* Sommaire */}
        <nav className="no-print hidden xl:block" aria-label="Sommaire">
          <div className="sticky top-24 space-y-0.5">
            <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Sommaire</div>
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
                  active === s.id ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <s.icon className={cn("size-4", active === s.id ? "text-brand-azure" : "opacity-60")} />
                {s.label}
              </a>
            ))}
            <div className="mt-4 rounded-xl border bg-card p-3 text-xs">
              <div className="text-muted-foreground">Vous êtes connecté en tant que</div>
              <div className="mt-0.5 font-semibold">{ROLES[user.role].label}</div>
              <div className="text-muted-foreground">{ROLES[user.role].perimetre}</div>
            </div>
          </div>
        </nav>

        <div className="min-w-0 space-y-12">
          {/* 1. Présentation */}
          <Section id="presentation" title="Présentation" intro="À quoi sert la plateforme et ce qu’elle couvre.">
            <div className="card-elevated space-y-4 p-6 text-sm leading-relaxed">
              <p>
                <b>ONIP Pilotage</b> est le tableau de bord de la Direction générale de l’Office national d’identification de la population (RDC) pour les{" "}
                <b>campagnes d’adressage</b>. Il donne une lecture claire et fiable de l’avancement du terrain et de la paie des agents temporaires.
              </p>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  { i: LayoutDashboard, t: "Pilotage des campagnes", d: "Indicateurs par campagne, statut de chaque zone (en préparation, en cours, terminée), alertes du terrain." },
                  { i: Users, t: "Gestion des agents", d: "Fiches agents, groupes pilotés par un superviseur, productivité, présence, équipement." },
                  { i: Wallet, t: "Paie des agents", d: "Lots hebdomadaires contrôlés à chaque étape (superviseur, DGA, DGA chargée des Finances, DG), réglés par mobile money, virement bancaire ou espèces." },
                ].map((m) => (
                  <div key={m.t} className="rounded-xl border bg-muted/30 p-4">
                    <m.i className="mb-2 size-5 text-brand-azure" />
                    <div className="font-semibold">{m.t}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{m.d}</p>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground">
                La plateforme ne remplace pas les outils existants (application terrain, SI RH, cartographie, parc de tablettes) : elle consolide leurs données, sans double saisie. Voir la page{" "}
                <Link href="/interoperabilite" className="text-brand-azure hover:underline">Interopérabilité</Link>.
              </p>
            </div>
          </Section>

          {/* 2. Démarrer */}
          <Section id="demarrer" title="Démarrer" intro="Les gestes de base pour prendre l’outil en main.">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Entrer et changer de profil</div>
                <Bullets
                  items={[
                    "Depuis l’accueil, « Explorer la plateforme » mène aux cartes de profils : choisissez DG, DGA, DGA chargée des Finances, superviseur ou agent.",
                    "En haut à droite, cliquez sur votre nom pour passer à un autre profil : chaque écran s’adapte aussitôt à ses droits et à son périmètre.",
                    "Lien direct : ajoutez ?as=<compte> à l’adresse d’une page (comptes ci-dessous).",
                  ]}
                />
                <div className="mt-4 overflow-hidden rounded-xl border">
                  <table className="w-full text-xs">
                    <tbody>
                      {USERS.map((u) => (
                        <tr key={u.id} className="border-b last:border-0">
                          <td className="px-3 py-2 font-mono">?as={u.id}</td>
                          <td className="py-2 font-medium">{u.nom}</td>
                          <td className="px-3 py-2 text-muted-foreground">{u.titre}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Raccourcis et réglages</div>
                <div className="space-y-2 text-sm">
                  {[
                    ["Ctrl K", "Recherche globale : agents, campagnes, zones et pages de votre périmètre."],
                    ["Ctrl B", "Réduire ou déplier le menu latéral."],
                    ["↺", "Réinitialiser les données de démonstration."],
                    ["☀ / ☾", "Thème clair ou sombre."],
                    ["🔔", "Notifications de votre profil ; « Tout marquer lu »."],
                    ["Échap", "Fermer une fenêtre, quitter le plein écran de la carte."],
                  ].map(([k, d]) => (
                    <div key={k} className="flex items-start gap-3">
                      <kbd className="min-w-14 shrink-0 whitespace-nowrap rounded-md border bg-muted px-2 py-0.5 text-center font-mono text-xs">{k}</kbd>
                      <span className="text-muted-foreground">{d}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
                  <Info className="size-4 shrink-0 text-amber-600" />
                  Démonstration : les données sont fictives et conservées uniquement dans votre navigateur. Aucune base de données.
                </div>
              </div>
            </div>
          </Section>

          {/* 3. Profils */}
          <Section id="profils" title="Profils & habilitations" intro="Cinq profils : chacun voit ce qui le concerne, et rien de plus.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {ROLE_ORDER.map((r) => (
                <div key={r} className={cn("card-elevated p-5", user.role === r && "ring-2 ring-brand-azure")}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-heading text-lg font-bold">{ROLES[r].label}</div>
                      <div className="text-xs text-muted-foreground">Périmètre : {ROLES[r].perimetre}</div>
                    </div>
                    {user.role === r && <Pill tone="bg-brand-azure/12 text-brand-azure">Votre profil</Pill>}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{ROLES[r].description}</p>
                  <div className="mt-3">
                    <Bullets items={ROLE_DETAIL[r].missions} icon={Check} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {ROLE_DETAIL[r].pages.map((p) => (
                      <span key={p} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{p}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="card-elevated mt-4 overflow-hidden">
              <div className="border-b px-5 py-3">
                <div className="font-semibold">Matrice des droits</div>
                <div className="text-xs text-muted-foreground">Actions réservées par profil. La consultation suit le périmètre de chacun.</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-2 font-medium">Action</th>
                      {ROLE_ORDER.map((r) => <th key={r} className="py-2 text-center font-medium">{ROLES[r].short}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(CAN) as (keyof typeof CAN)[]).map((k) => (
                      <tr key={k} className="border-b last:border-0">
                        <td className="px-5 py-2">{CAN_LABEL[k]}</td>
                        {ROLE_ORDER.map((r) => (
                          <td key={r} className="text-center">
                            {CAN[k].includes(r) ? <Check className="mx-auto size-4 text-emerald-600" /> : <Minus className="mx-auto size-4 text-muted-foreground/40" />}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-brand-azure" />
                Séparation des tâches : celui qui atteste (superviseur) ne valide pas ; celui qui valide (DGA) ne vise pas ; celui qui vise (DGA chargée des Finances) n’approuve pas ; seul le DG ordonne le paiement, exécuté ensuite par la DGA chargée des Finances.
              </div>
            </div>
          </Section>

          {/* 4. Organisation */}
          <Section id="organisation" title="Organisation du terrain" intro="Comment les données sont structurées, de la campagne à l’agent.">
            <div className="card-elevated p-6">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                {[
                  { t: "Campagne", d: "Une entité (commune, ville, territoire, province), un objectif de ménages, un budget, des dates, un superviseur principal.", i: Flag },
                  { t: "Zones", d: "Les quartiers de la campagne. Chaque zone a un objectif de ménages, un statut et un groupe affecté.", i: MapIcon },
                  { t: "Groupes", d: "Chaque groupe est piloté par un superviseur et animé par un chef d’équipe ; il couvre une ou plusieurs zones.", i: UsersRound },
                  { t: "Agents", d: "Chaque agent de terrain appartient à un groupe, donc relève d’un superviseur. Fonction, tablette, mode de règlement (mobile money, banque ou espèces).", i: Users },
                ].map((n, i) => (
                  <div key={n.t} className="relative rounded-xl border bg-muted/30 p-4">
                    <n.i className="mb-2 size-5 text-brand-azure" />
                    <div className="font-semibold">{n.t}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{n.d}</p>
                    {i < 3 && <ArrowRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-card text-muted-foreground md:block" />}
                  </div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                <div>
                  <div className="mb-2 font-semibold">Fonctions des agents</div>
                  <Bullets items={Object.values(FONCTIONS).map((f) => f.label)} />
                </div>
                <div>
                  <div className="mb-2 font-semibold">Ce que voit un superviseur</div>
                  <p className="text-muted-foreground">
                    Uniquement les groupes qu’il pilote : leurs agents, leurs zones et les paiements de ces agents. Ses campagnes sont celles qui contiennent au moins un de ses groupes. Le DGA Technique peut confier un groupe à un autre superviseur depuis « Groupes & équipes ».
                  </p>
                </div>
              </div>
            </div>
          </Section>

          {/* 5. Parcours */}
          <Section id="parcours" title="Parcours utilisateurs" intro="Le déroulé type de chaque profil. Les liens ouvrent l’écran avec le bon profil.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {PARCOURS.map((p) => (
                <div key={p.role} className="card-elevated p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-heading text-base font-bold">{p.titre}</div>
                    <Pill tone="bg-brand-navy/10 text-brand-navy dark:text-sky-300">{ROLES[p.role].short}</Pill>
                  </div>
                  <ol className="relative mt-4 space-y-4 border-l pl-5">
                    {p.etapes.map((e, i) => (
                      <li key={e.t} className="relative">
                        <span className="absolute top-0 -left-[31px] grid size-5 place-items-center rounded-full bg-brand-azure text-[10px] font-bold text-white">{i + 1}</span>
                        <div className="text-sm font-semibold">{e.t}</div>
                        <p className="text-xs leading-relaxed text-muted-foreground">{e.d}</p>
                        {e.href && (
                          <Link href={e.href} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-azure hover:underline">
                            Essayer <ArrowRight className="size-3" />
                          </Link>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </Section>

          {/* 6. Cycles */}
          <Section id="cycles" title="Cycles de vie" intro="Les états par lesquels passent une campagne, une zone, un lot et un paiement.">
            <div className="space-y-4">
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Campagne</div>
                <Flow
                  steps={[
                    { t: CAMPAGNE_STATUT.planifiee.label, s: "Créée par le DGA Technique ; zones en préparation, équipes constituées.", tone: "bg-violet-500" },
                    { t: CAMPAGNE_STATUT.en_cours.label, s: "Agents sur le terrain, fiches synchronisées, paie hebdomadaire.", tone: "bg-sky-500" },
                    { t: CAMPAGNE_STATUT.cloturee.label, s: "Toutes les zones terminées, contrats des agents clos.", tone: "bg-emerald-500" },
                  ]}
                />
              </div>
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Zone — les trois états définis par la Direction générale</div>
                <Flow
                  steps={ZONE_ORDER.map((s) => ({
                    t: ZONE_STATUT[s].label,
                    s: s === "preparation" ? "Repérage, délimitation, affectation d’un groupe." : s === "en_cours" ? "Recensement des ménages et attribution des adresses." : "Objectif de ménages atteint, zone close.",
                    tone: s === "preparation" ? "bg-amber-500" : s === "en_cours" ? "bg-blue-600" : "bg-emerald-600",
                  }))}
                />
                <p className="mt-3 text-xs text-muted-foreground">Le superviseur ou le DGA Technique change le statut ; un retour en arrière est possible. Chaque changement est horodaté, inscrit au journal et notifié.</p>
              </div>
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Lot de paie hebdomadaire</div>
                <Flow
                  steps={[
                    { t: "Attestation", s: `Superviseur · fin des travaux + fiches de présence · « ${LOT_STATUT.brouillon.label} »` },
                    { t: "Validation", s: `DGA Finances · « ${LOT_STATUT.soumis.label} »` },
                    { t: "Approbation", s: `DG · montants · « ${LOT_STATUT.valide_finances.label} »` },
                    { t: "Paiement", s: `Personnes habilitées, hors plateforme · « ${LOT_STATUT.approuve_dg.label} »`, tone: "bg-sky-600" },
                    { t: "Confirmation", s: `Journal et montants payés · « ${LOT_STATUT.decaisse.label} »`, tone: "bg-emerald-600" },
                  ]}
                />
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs md:grid-cols-2">
                  <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                    <b>Renvoi :</b> à la validation, la DGA Finances peut renvoyer le lot au superviseur avec une note motivant les corrections. Il passe « {LOT_STATUT.rejete.label} » ; le superviseur le corrige et le soumet à nouveau. Les notes restent dans l’historique du lot.
                  </div>
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                    <b>Échec de paiement :</b> à la confirmation, les paiements non aboutis sont signalés « Échec » avec un motif. Une fois repris hors plateforme, la DGA chargée des Finances les confirme ; ils passent « Payé ».
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {/* 7. Interface */}
          <Section id="interface" title="Éléments communs de l’interface" intro="Ce que l’on retrouve sur tous les écrans.">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[
                { t: "Menu latéral", d: ["Rubriques Pilotage, Ressources humaines, Paie, Données et Aide, filtrées selon le profil.", "Pastille dorée sur « Paie & paiements » : nombre de lots qui attendent votre action.", "« Réduire le menu » (Ctrl B) pour gagner de la place ; en mobile, le menu s’ouvre avec le bouton ☰."] },
                { t: "En-tête", d: ["Recherche globale (Ctrl K).", "Rappel du périmètre du profil connecté.", "Réinitialisation des données, thème, notifications et sélecteur de profil."] },
                { t: "Indicateurs et graphiques", d: ["Les cartes d’indicateurs avec une flèche sont cliquables et ouvrent la liste détaillée.", "Survolez un graphique pour lire les valeurs exactes."] },
                { t: "Bouton « Exporter »", d: ["Présent sur la plupart des listes : rapports Excel, Word et PDF (indicateurs, graphiques en couleurs, tableau mis en forme) ou données CSV / JSON.", "L’export reprend les filtres en cours."] },
                { t: "Notifications", d: ["Chaque action importante notifie les profils concernés (ex. lot soumis → DGA, lot validé → DGA chargée des Finances, lot visé → DG, lot approuvé → DGA chargée des Finances et agents).", "Un point bleu signale les notifications non lues."] },
                { t: "Couleurs de statut", d: ["Ambre : en préparation / en attente. Bleu : en cours. Vert : terminé / payé. Rouge : échec / rejet. Violet : planifié."] },
              ].map((b) => (
                <div key={b.t} className="card-elevated p-5">
                  <div className="mb-2 font-semibold">{b.t}</div>
                  <Bullets items={b.d} />
                </div>
              ))}
            </div>
          </Section>

          {/* 8. Pages */}
          <Section id="pages" title="Les pages, une à une" intro={`${PAGES.length} écrans décrits en détail : accès, objectif, contenu, actions et paramètres d’adresse.`}>
            <div className="no-print relative mb-4">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans les pages (ex. relancer, carte, barème, export…)" className="h-10 rounded-xl pl-9" />
            </div>
            <div className="no-print mb-4 flex flex-wrap gap-1.5">
              {pages.map((p) => (
                <a key={p.route} href={`#page-${p.route}`} className="rounded-full border bg-card px-2.5 py-1 text-xs hover:border-brand-azure/50">
                  {p.titre.split(" (")[0]}
                </a>
              ))}
            </div>
            {pages.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Aucune page ne correspond à « {q} ».</p>}
            <div className="space-y-4">
              {pages.map((p) => {
                const ok = p.acces.includes(user.role)
                return (
                  <article key={p.route} id={`page-${p.route}`} className="card-elevated scroll-mt-24 overflow-hidden">
                    <header className="flex flex-col gap-3 border-b bg-muted/30 px-5 py-4 md:flex-row md:items-center md:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-card ring-1 ring-border">
                          <p.icon className="size-4 text-brand-azure" />
                        </span>
                        <div>
                          <h3 className="font-heading text-base font-bold">{p.titre}</h3>
                          <code className="font-mono text-[11px] text-muted-foreground">{p.route}</code>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Accès</div>
                        <RoleBadges roles={p.acces} />
                        {p.lien && ok && (
                          <Link href={p.lien} className="no-print inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1 text-xs font-medium hover:border-brand-azure/50">
                            Ouvrir <ArrowRight className="size-3" />
                          </Link>
                        )}
                      </div>
                    </header>
                    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1fr_320px]">
                      <div className="space-y-4">
                        <p className="text-sm"><b>Objectif.</b> {p.objectif}</p>
                        {p.variantes && (
                          <div className="rounded-xl border border-brand-azure/25 bg-brand-azure/5 p-3">
                            <div className="mb-1 text-xs font-semibold">Selon le profil</div>
                            <Bullets items={p.variantes} />
                          </div>
                        )}
                        <div>
                          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contenu de l’écran</div>
                          <Bullets items={p.contenu} />
                        </div>
                      </div>
                      <div className="space-y-4">
                        {p.actions && (
                          <div>
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Actions possibles</div>
                            <Bullets items={p.actions} icon={Check} />
                          </div>
                        )}
                        {p.url && (
                          <div>
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Paramètres d’adresse</div>
                            <ul className="space-y-1">
                              {p.url.map((u) => <li key={u} className="rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[11px]">{u}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </Section>

          {/* 9. Référentiels */}
          <Section id="referentiels" title="Référentiels & calcul de la paie" intro="Les listes de valeurs utilisées partout dans l’outil.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Statuts</div>
                <div className="space-y-3 text-xs">
                  {[
                    ["Zone", ZONE_ORDER.map((s) => ZONE_STATUT[s])],
                    ["Campagne", Object.values(CAMPAGNE_STATUT)],
                    ["Lot de paie", Object.values(LOT_STATUT)],
                    ["Paiement", Object.values(PAIEMENT_STATUT)],
                    ["Agent", Object.values(AGENT_STATUT)],
                  ].map(([k, vs]) => (
                    <div key={k as string} className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 shrink-0 font-semibold">{k as string}</span>
                      {(vs as { label: string; tone: string }[]).map((v) => <Pill key={v.label} tone={v.tone}>{v.label}</Pill>)}
                    </div>
                  ))}
                </div>
              </div>
              <div className="card-elevated p-5">
                <div className="mb-3 font-semibold">Modes de règlement</div>
                <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {CANAL_ORDER.map((c) => {
                    const I = c === "banque" ? Landmark : c === "especes" ? Banknote : Smartphone
                    return (
                      <div key={c} className="rounded-xl border p-3 text-xs">
                        <div className="flex items-center gap-1.5 text-sm font-medium"><I className="size-4" style={{ color: CANAUX[c].color }} /> {CANAUX[c].label}</div>
                        <p className="mt-1 text-muted-foreground">{CANAUX[c].detail}</p>
                      </div>
                    )
                  })}
                </div>
                <div className="mb-2 text-xs font-semibold">Opérateurs mobile money</div>
                <div className="grid grid-cols-2 gap-2">
                  {OPERATEURS.map((o) => (
                    <div key={o.id} className="flex items-center gap-2 rounded-xl border p-3 text-sm">
                      <span className="size-2.5 rounded-sm" style={{ background: o.color }} />
                      <span className="font-medium">{o.id}</span>
                      <span className="ml-auto font-mono text-[10px] text-muted-foreground">+243 {o.prefixes.join("/")}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Chaque paiement confirmé reçoit une référence : celle de l’opérateur pour le mobile money, VIR… pour un virement, BRD-… pour un bordereau de caisse.</p>
              </div>
            </div>
            <div className="card-elevated mt-4 overflow-hidden">
              <div className="border-b px-5 py-3">
                <div className="font-semibold">Barèmes par défaut</div>
                <div className="text-xs text-muted-foreground">Modifiables par la DGA chargée des Finances dans « Catégories & barèmes ».</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-2 font-medium">Code</th>
                      <th className="py-2 font-medium">Catégorie</th>
                      <th className="py-2 text-right font-medium">Montant</th>
                      <th className="px-5 py-2 font-medium">Règle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CATEGORIES.map((c) => (
                      <tr key={c.id} className="border-b last:border-0">
                        <td className="px-5 py-2 font-mono text-xs">{c.code}</td>
                        <td className="py-2 font-medium">{c.libelle}</td>
                        <td className="py-2 text-right font-mono text-xs whitespace-nowrap">{c.montantUSD} $US {MODE_LABEL[c.mode]}</td>
                        <td className="px-5 py-2 text-xs text-muted-foreground">{c.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t bg-muted/30 px-5 py-4 text-sm">
                <div className="mb-1 font-semibold">Calcul du net hebdomadaire d’un agent</div>
                <code className="block rounded-lg bg-card px-3 py-2 font-mono text-xs">
                  net = jours prestés × barème de la fonction + prime + forfait − retenue
                </code>
                <Bullets
                  items={[
                    "Prime de performance (recenseurs) : 0,12 $US par fiche validée au-delà de 20 fiches par jour presté.",
                    "Forfait communication et transport : 10 $US par semaine dès 3 jours prestés.",
                    "Retenue : montant éventuel déduit (absence injustifiée, matériel…).",
                    "Les montants sont enregistrés en dollars américains. Ils s’affichent en USD ou en CDF selon la devise choisie (en-tête ou Paramètres), au taux fixé par la DGA chargée des Finances (2 850 CDF pour 1 USD au départ de la démonstration).",
                  ]}
                />
              </div>
            </div>
          </Section>

          {/* 10. Glossaire */}
          <Section id="glossaire" title="Glossaire">
            <div className="card-elevated divide-y">
              {GLOSSAIRE.map(([t, d]) => (
                <div key={t} className="grid grid-cols-1 gap-1 px-5 py-3 md:grid-cols-[220px_1fr]">
                  <dt className="text-sm font-semibold">{t}</dt>
                  <dd className="text-sm text-muted-foreground">{d}</dd>
                </div>
              ))}
            </div>
          </Section>

          {/* 11. FAQ */}
          <Section id="faq" title="Questions fréquentes">
            <div className="space-y-2">
              {FAQ.map(([q2, a]) => (
                <details key={q2} className="card-elevated group p-4 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
                    {q2}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-2 text-sm text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </Section>

          {/* 12. Limites */}
          <Section id="limites" title="Limites de la démonstration" intro="Ce qui est simulé dans cette version et devra être raccordé en production.">
            <div className="card-elevated p-5">
              <Bullets
                icon={Info}
                items={[
                  "Données fictives et déterministes, créées au premier chargement et conservées dans le navigateur (localStorage). Aucune base de données ni compte utilisateur réel.",
                  "Le contrôle d’accès est appliqué dans l’interface ; en production, il devra aussi l’être côté serveur avec une authentification.",
                  "Le décaissement (mobile money, virements bancaires, remises en espèces), les synchronisations des connecteurs et les notifications sont simulés.",
                  "Le nom de la DGA chargée des Finances est fictif dans cette démonstration.",
                  "Positions des quartiers approximatives sur la carte ; les fonds de carte gratuits (OpenStreetMap) nécessitent une connexion internet.",
                  "Les lots de paie sont gérés par campagne ; si une campagne est partagée entre plusieurs superviseurs, chacun atteste un lot qui couvre toute la campagne.",
                ]}
              />
            </div>
          </Section>
          <div className="hidden justify-center border-t pt-6 print:flex">
            <PoweredBy className="text-xs" />
          </div>
        </div>
      </div>
    </>
  )
}
