import type { LatLng } from "./geo"

/**
 * Référentiel des 24 communes de la ville-province de Kinshasa et de leurs quartiers.
 * Liste de travail : à rapprocher de la nomenclature officielle de l’Hôtel de Ville avant mise en production
 * (le référentiel est chargé depuis ce fichier et peut être remplacé par un import).
 */
export interface CommuneRef {
  nom: string
  district: "Lukunga" | "Funa" | "Mont-Amba" | "Tshangu"
  centre: LatLng
  quartiers: string[]
}

export const COMMUNES_KINSHASA: CommuneRef[] = [
  { nom: "Bandalungwa", district: "Funa", centre: [-4.343, 15.285], quartiers: ["Adoula", "Bisengo", "Camp Kokolo", "Lingwala", "Lubudi", "Makelele", "Molaert", "Tshibangu"] },
  { nom: "Barumbu", district: "Lukunga", centre: [-4.313, 15.323], quartiers: ["Bitshaku-Tshaku", "Funa I", "Funa II", "Kapinga Bapu", "Kasaï", "Libulu", "Mozindo", "Ndolo", "Tshimanga"] },
  { nom: "Bumbu", district: "Funa", centre: [-4.372, 15.283], quartiers: ["Dipiya", "Kasaï", "Lokoro", "Lukenie", "Matadi", "Mbandaka", "Mfimi", "Mongala", "Ntomba", "Ubangi"] },
  { nom: "Gombe", district: "Lukunga", centre: [-4.309, 15.302], quartiers: ["Batetela", "Croix-Rouge", "Golf", "Haut-Commandement", "Lemera", "Révolution", "Clinique", "Commerce", "Fleuve", "Gare"] },
  { nom: "Kalamu", district: "Funa", centre: [-4.345, 15.317], quartiers: ["Matonge I", "Matonge II", "Matonge III", "Yolo-Nord", "Yolo-Sud", "Immo-Congo", "Kimbangu", "Pinzi", "Victoire", "Kauka II"] },
  { nom: "Kasa-Vubu", district: "Funa", centre: [-4.338, 15.306], quartiers: ["ONL", "Assossa", "Lodja", "Katanga", "Salongo", "Anc. Kasa-Vubu", "Kauka", "Lubumbashi"] },
  { nom: "Kimbanseke", district: "Tshangu", centre: [-4.43, 15.4], quartiers: ["Kingasani", "Mikondo", "Bahumbu", "Mulie", "Malonda", "Mapela", "Biyela", "Kisantu", "Ngamazita", "Sakombi", "Kikimi"] },
  { nom: "Kinshasa", district: "Lukunga", centre: [-4.323, 15.315], quartiers: ["Aketi", "Boyoma", "Djalo", "Madimba", "Mongala", "Ngbaka", "Pende"] },
  { nom: "Kintambo", district: "Lukunga", centre: [-4.33, 15.273], quartiers: ["Bangu", "Itimbiri", "Jamaïque", "Kilimani", "Lisala", "Luka", "Nganda", "Salongo", "Tshinkela", "Wenze"] },
  { nom: "Kisenso", district: "Mont-Amba", centre: [-4.41, 15.34], quartiers: ["Bikanga", "Dingi-Dingi", "Kabila", "Kisenso-Gare", "Libération", "Mbuku", "Mission", "Nsola", "Paix", "Regideso"] },
  { nom: "Lemba", district: "Mont-Amba", centre: [-4.39, 15.32], quartiers: ["Commercial", "Échangeur", "Foire", "Gombele", "Kemi", "Kimpwanza", "Livulu", "Madrandele", "Mbanza-Lemba", "Molo", "Salongo", "Superette", "Terminus"] },
  { nom: "Limete", district: "Mont-Amba", centre: [-4.358, 15.345], quartiers: ["Industriel", "Résidentiel", "Mososo", "Funa", "Kingabwa", "Mombele", "Masiala", "Agricole", "Kingabwa-Village", "Salongo", "Mateba", "Ndanu"] },
  { nom: "Lingwala", district: "Lukunga", centre: [-4.322, 15.297], quartiers: ["30 Juin", "Lokole", "Ngunda Lokombe", "Paka-Djuma", "Singa Mopepe", "Voix du Peuple", "Wenze"] },
  { nom: "Makala", district: "Funa", centre: [-4.375, 15.305], quartiers: ["Bagata", "Kisantu", "Kwango", "Lemba-Imbu", "Lukunga", "Mabulu I", "Mabulu II", "Malala", "Salongo", "Selembao", "Wamba"] },
  { nom: "Maluku", district: "Tshangu", centre: [-4.06, 15.54], quartiers: ["Bu", "Dumi", "Kimpoko", "Maluku-Centre", "Mbankana", "Menkao", "Mongata"] },
  { nom: "Masina", district: "Tshangu", centre: [-4.385, 15.39], quartiers: ["Abattoir", "Boba", "Kimbangu", "Lubamba", "Mapela", "Petro-Congo", "Mfumu Mvula", "Sans Fil", "Tshuenge"] },
  { nom: "Matete", district: "Mont-Amba", centre: [-4.385, 15.35], quartiers: ["Banunu", "Batandu", "Dondo", "Kinsaku", "Lokele", "Lumumba", "Malandi", "Maziba", "Mbomipoko", "Ngilima", "Totaka", "Vivi"] },
  { nom: "Mont-Ngafula", district: "Mont-Amba", centre: [-4.45, 15.27], quartiers: ["Kimbondo", "Kimwenza", "Kindele", "Lutendele", "Matadi-Kibala", "Matadi-Mayo", "Mitendi", "Mama Yemo", "Ngansele", "Plateau"] },
  { nom: "Ndjili", district: "Tshangu", centre: [-4.4, 15.37], quartiers: Array.from({ length: 13 }, (_, i) => `Quartier ${i + 1}`) },
  { nom: "Ngaba", district: "Mont-Amba", centre: [-4.38, 15.32], quartiers: ["Baobab", "Bulambemba", "Luyi", "Mateba", "Mpila", "Mukulua"] },
  { nom: "Ngaliema", district: "Lukunga", centre: [-4.355, 15.25], quartiers: ["Binza Pigeon", "Ma Campagne", "Kinsuka", "Mont-Fleury", "Joli Parc", "Djelo Binza", "Lukunga", "Musey", "Basoko", "Anciens Combattants", "Kimpe", "Lonzo", "Congo", "Bumba", "Météo", "Punda", "Manenga"] },
  { nom: "Ngiri-Ngiri", district: "Funa", centre: [-4.352, 15.298], quartiers: ["24 Novembre", "Diomi", "Elengesa", "Khartoum", "Petit-Pont", "Saïo", "Synkin"] },
  { nom: "Nsele", district: "Tshangu", centre: [-4.38, 15.5], quartiers: ["Badara", "Buma", "Dingi-Dingi", "Kinkole", "Mikala", "Mikonga", "Mpasa", "Ngina", "Pêcheur", "Sicotra"] },
  { nom: "Selembao", district: "Funa", centre: [-4.38, 15.28], quartiers: ["Badiadingi", "Cité Verte", "Inga", "Kalunga", "Konde", "Lubudi", "Madiata", "Muana Tunu", "Ngafani", "Nkingu", "Pululu Mbambu"] },
]

export const communeRef = (nom?: string) => COMMUNES_KINSHASA.find((c) => c.nom === nom)
