/**
 * OCR libre et gratuit des fiches papier de recensement (Tesseract.js, licence Apache 2.0).
 * La reconnaissance tourne entièrement dans le navigateur : aucun serveur, aucun compte, aucun coût.
 * Le moteur et le modèle de langue française sont servis par l’application elle-même (public/ocr/,
 * copiés depuis node_modules par scripts/copier-ocr.mjs) : aucun CDN externe. Ils sont mis en cache
 * au premier scan ; les lectures suivantes fonctionnent hors connexion.
 *
 * Limite : Tesseract est optimisé pour le texte imprimé ou écrit en capitales. L’écriture cursive est lue
 * moins bien : ces champs reviennent avec une confiance faible et sont signalés pour vérification.
 */
import type { FormulaireChamp } from "./types"

export type ChampsLus = Record<FormulaireChamp, string>
export type ConfianceLue = Record<FormulaireChamp, number>
export type LigneOcr = { text: string; confidence: number; words?: { text: string; confidence: number }[] }

const TYPES_LOGEMENT = ["Maison individuelle", "Parcelle partagée", "Appartement", "Habitat précaire"]

/** Repères des libellés imprimés sur la fiche (texte normalisé : minuscules, sans accents). */
const LIBELLES: { id: FormulaireChamp; repere: RegExp; fin: RegExp }[] = [
  { id: "chefMenage", repere: /\bnom\b/, fin: /nom(\s+du)?(\s+chef)?(\s+de)?(\s+m\S*)?/ },
  { id: "sexeChef", repere: /\bsexe\b/, fin: /sexe(\s+du)?(\s+chef)?(\s+de)?(\s+m\S*)?/ },
  { id: "avenue", repere: /\bavenue\b|^\s*rue\b/, fin: /avenue(\s*[/|l1]\s*|\s+ou\s+|\s+)rue|avenue|rue/ },
  { id: "numero", repere: /parcelle/, fin: /(n\S{0,2}\s*)?(de\s+)?parcelle/ },
  { id: "tailleMenage", repere: /\btaille\b/, fin: /taille(\s+du)?(\s+m\S*)?/ },
  { id: "telephone", repere: /\btel\S*phone\b|\btel\b/, fin: /tel\S*phone(\s+du)?(\s+m\S*)?|tel\.?/ },
  { id: "typeLogement", repere: /logement/, fin: /(type\s+de\s+)?logement/ },
  { id: "dateCollecte", repere: /\bdate\b/, fin: /date(\s+de)?(\s+collecte)?/ },
]

/** Minuscule sans accent, caractère par caractère (même longueur que l’original pour garder les positions). */
const plat = (s: string) => Array.from(s, (c) => (c.normalize("NFD")[0] ?? c).toLowerCase()).join("")
const nettoyer = (s: string) => s.replace(/^[\s:;.,|_\-–—=]+/, "").replace(/[\s|_]+$/, "").replace(/\s{2,}/g, " ").trim()

function libelle(ligne: string) {
  const p = plat(ligne)
  for (const l of LIBELLES) {
    if (!l.repere.test(p)) continue
    const m = l.fin.exec(p)
    const fin = m ? m.index + m[0].length : 0
    // Nombre de mots occupés par le libellé imprimé (pour isoler les mots manuscrits de la valeur).
    const motsLibelle = ligne.slice(0, fin).trim().split(/\s+/).filter(Boolean).length
    return { id: l.id, valeur: nettoyer(ligne.slice(fin)), motsLibelle }
  }
  return null
}

/** Mise au format attendu ; `ok` = la valeur lue a la forme attendue pour ce champ. */
function normaliser(id: FormulaireChamp, brut: string): { valeur: string; ok: boolean } {
  const p = plat(brut)
  switch (id) {
    case "sexeChef":
      if (/^f|femme|femin/.test(p)) return { valeur: "F", ok: true }
      if (/^[hm]|homme|mascul/.test(p)) return { valeur: "M", ok: true }
      return { valeur: "", ok: false }
    case "numero": {
      const d = brut.match(/\d+[a-zA-Z]?/)?.[0] ?? ""
      return { valeur: d, ok: d !== "" }
    }
    case "tailleMenage": {
      const n = Number(brut.match(/\d+/)?.[0] ?? NaN)
      return n >= 1 && n <= 40 ? { valeur: String(n), ok: true } : { valeur: "", ok: false }
    }
    case "telephone": {
      let d = brut.replace(/[oO]/g, "0").replace(/\D/g, "")
      if (d.length === 10 && d.startsWith("0")) d = "243" + d.slice(1)
      if (d.length === 9) d = "243" + d
      if (d.length === 12 && d.startsWith("243")) return { valeur: `+243 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}`, ok: true }
      return { valeur: brut.trim(), ok: false }
    }
    case "typeLogement": {
      const t = /maison|indiv/.test(p) ? 0 : /partag/.test(p) ? 1 : /appart/.test(p) ? 2 : /precair|habitat/.test(p) ? 3 : -1
      return t >= 0 ? { valeur: TYPES_LOGEMENT[t], ok: true } : { valeur: "", ok: false }
    }
    case "dateCollecte": {
      const iso = brut.match(/(20\d{2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/)
      const fr = brut.match(/(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d{2})/)
      const [a, m, j] = iso ? [iso[1], iso[2], iso[3]] : fr ? [fr[3], fr[2], fr[1]] : []
      if (!a || !m || !j || Number(m) < 1 || Number(m) > 12 || Number(j) < 1 || Number(j) > 31) return { valeur: "", ok: false }
      return { valeur: `${a}-${m.padStart(2, "0")}-${j.padStart(2, "0")}`, ok: true }
    }
    case "avenue": {
      const v = brut.replace(/^av(enue)?\.?\s+/i, "Av. ")
      return { valeur: v, ok: /[a-zA-Z]{3}/.test(v) }
    }
    case "chefMenage":
      return { valeur: brut, ok: /[a-zA-ZÀ-ÿ]{2,}\s+[a-zA-ZÀ-ÿ]{2,}/.test(brut) }
  }
}

/** Confiance des seuls mots de la valeur : le libellé imprimé, toujours bien lu, gonflerait la moyenne de la ligne. */
function confianceValeur(ligne: LigneOcr, motsLibelle: number) {
  const mots = ligne.words?.slice(motsLibelle).filter((w) => /[\p{L}\p{N}]/u.test(w.text))
  return mots?.length ? Math.min(...mots.map((w) => w.confidence)) : ligne.confidence
}

const ORDRE = LIBELLES.map((l) => l.id)
const compterMots = (t: string) => t.trim().split(/\s+/).filter(Boolean).length
/** Sépare colonne libellé / colonne valeur : Tesseract conserve le large espace qui les sépare. */
const colonnes = (t: string) => {
  const m = /\s{3,}/.exec(t)
  return m ? { gauche: t.slice(0, m.index), droite: t.slice(m.index + m[0].length) } : null
}

/**
 * Associe les lignes reconnues aux champs de la fiche. Chaque ligne porte un libellé imprimé (colonne gauche)
 * et la valeur manuscrite (colonne droite), ou la valeur sur la ligne suivante.
 * Si un libellé est mal lu, la ligne est rattachée au champ attendu d’après l’ordre fixe de la fiche,
 * avec une confiance plafonnée pour qu’elle soit vérifiée.
 */
export function analyserLignes(lignes: LigneOcr[]): { champs: ChampsLus; confiance: ConfianceLue; trouves: number } {
  const champs = {} as ChampsLus
  const confiance = {} as ConfianceLue
  for (const l of LIBELLES) {
    champs[l.id] = ""
    confiance[l.id] = 0
  }
  const vus = new Set<FormulaireChamp>()
  let attendu = 0
  lignes.forEach((ligne, i) => {
    if (/fiche|recensement|signature/.test(plat(ligne.text))) return
    const r = libelle(ligne.text)
    const c = colonnes(ligne.text)
    let id: FormulaireChamp
    let brut: string
    let motsLibelle: number
    let devine = false
    if (r) {
      id = r.id
      brut = c ? nettoyer(c.droite) : r.valeur
      motsLibelle = c ? compterMots(c.gauche) : r.motsLibelle
    } else if (c && attendu < ORDRE.length && vus.size > 0) {
      id = ORDRE[attendu]
      brut = nettoyer(c.droite)
      motsLibelle = compterMots(c.gauche)
      devine = true
    } else return
    if (vus.has(id)) return
    vus.add(id)
    attendu = ORDRE.indexOf(id) + 1
    let conf = confianceValeur(ligne, motsLibelle)
    const suivante = lignes[i + 1]
    if (!brut && suivante && !libelle(suivante.text)) {
      brut = nettoyer(suivante.text)
      conf = confianceValeur(suivante, 0)
    }
    if (!brut) return
    const n = normaliser(id, brut)
    champs[id] = n.valeur
    // Confiance Tesseract (0–100) ramenée à 0–1, plafonnée quand la valeur n’a pas la forme attendue
    // ou quand le champ a été déduit de la position de la ligne.
    const plafond = !n.ok ? 0.5 : devine ? 0.75 : 0.99
    confiance[id] = n.valeur ? Math.round(Math.min(conf / 100, plafond) * 100) / 100 : 0
  })
  return { champs, confiance, trouves: vus.size }
}

/** Niveaux de gris + étirement du contraste : améliore nettement la lecture des photos de téléphone. */
async function pretraiter(image: string): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = image
  await img.decode()
  const canvas = document.createElement("canvas")
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = px.data
  const gris = new Uint8ClampedArray(d.length / 4)
  const hist = new Uint32Array(256)
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    gris[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    hist[gris[j]]++
  }
  // Bornes à 2 % / 98 % de l’histogramme.
  const seuil = gris.length * 0.02
  let bas = 0, haut = 255
  for (let s = 0; bas < 255 && (s += hist[bas]) < seuil; bas++);
  for (let s = 0; haut > 0 && (s += hist[haut]) < seuil; haut--);
  const etendue = Math.max(1, haut - bas)
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const v = Math.max(0, Math.min(255, ((gris[j] - bas) * 255) / etendue))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(px, 0, 0)
  return canvas
}

type Worker = Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>
let worker: Promise<Worker> | null = null
let suivi: ((p: number) => void) | undefined

function moteur() {
  if (!worker) {
    worker = (async () => {
      const { createWorker, OEM, PSM } = await import("tesseract.js")
      const w = await createWorker("fra", OEM.LSTM_ONLY, {
        // Fichiers servis localement (voir scripts/copier-ocr.mjs) plutôt que depuis le CDN jsDelivr.
        workerPath: "/ocr/worker.min.js",
        workerBlobURL: false,
        corePath: "/ocr/core",
        langPath: "/ocr/lang",
        logger: (m) => {
          if (m.status === "recognizing text") suivi?.(0.3 + m.progress * 0.7)
          else if (m.status.startsWith("loading")) suivi?.(Math.min(0.3, m.progress * 0.3))
        },
      })
      // Bloc uniforme : chaque ligne garde ensemble le libellé imprimé et la valeur manuscrite.
      await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" })
      return w
    })()
    worker.catch(() => (worker = null))
  }
  return worker
}

/** Lit une photo de fiche (data URL) et renvoie les champs pré-remplis avec leur confiance. */
export async function lireFormulaire(image: string, onProgress?: (p: number) => void) {
  suivi = onProgress
  try {
    const [w, canvas] = await Promise.all([moteur(), pretraiter(image)])
    const { data } = await w.recognize(canvas, {}, { text: true, blocks: true })
    const lignes: LigneOcr[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => ({ text: l.text.trim(), confidence: l.confidence, words: l.words.map((w) => ({ text: w.text, confidence: w.confidence })) })))).filter((l) => l.text)
    return analyserLignes(lignes)
  } finally {
    suivi = undefined
  }
}
