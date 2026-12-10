"use client"

import type { Agent, Fonction, Operateur, PieceType } from "./types"
import type { ImportRow } from "./store"

/**
 * Import du registre central des agents : fichier Excel (.xlsx) ou CSV transmis par le département chargé du recrutement.
 * Lecture locale dans le navigateur (aucun envoi), contrôles d’unicité et de cohérence avant intégration.
 */

/** Colonnes attendues (en-têtes insensibles à la casse et aux accents). */
export const COLONNES: { key: keyof ImportRow; label: string; requis?: boolean; alias: string[] }[] = [
  { key: "identifiant", label: "Identifiant", requis: true, alias: ["identifiant", "id", "id recrutement", "numero identification", "numero", "matricule recrutement", "code"] },
  { key: "nom", label: "Nom", requis: true, alias: ["nom"] },
  { key: "postnom", label: "Postnom", alias: ["postnom", "post-nom", "post nom"] },
  { key: "prenom", label: "Prénom", requis: true, alias: ["prenom"] },
  { key: "sexe", label: "Sexe", requis: true, alias: ["sexe", "genre"] },
  { key: "telephone", label: "Téléphone", requis: true, alias: ["telephone", "tel", "phone", "contact"] },
  { key: "mobileMoney", label: "Numéro mobile money", alias: ["mobile money", "numero mobile money", "momo", "mobilemoney"] },
  { key: "operateur", label: "Opérateur", alias: ["operateur", "operateur mobile money"] },
  { key: "pieceType", label: "Type de pièce", alias: ["type de piece", "piece", "type piece"] },
  { key: "pieceNumero", label: "N° de pièce", alias: ["numero de piece", "n de piece", "numero piece", "n piece"] },
  { key: "nin", label: "NIN", alias: ["nin", "numero d identification nationale"] },
  { key: "fonction", label: "Fonction", alias: ["fonction", "poste", "role"] },
  { key: "niveauEtude", label: "Niveau d’études", alias: ["niveau d etudes", "niveau etude", "etudes"] },
  { key: "commune", label: "Commune de résidence", alias: ["commune", "commune de residence"] },
]

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’'°_.]/g, " ").replace(/\s+/g, " ").trim()

const FONCTION_MAP: Record<string, Fonction> = { recenseur: "recenseur", "agent recenseur": "recenseur", "chef d equipe": "chef_equipe", "chef equipe": "chef_equipe", superviseur: "superviseur_zone", "superviseur de zone": "superviseur_zone", cartographe: "cartographe" }
const OPS: Operateur[] = ["M-Pesa", "Orange Money", "Airtel Money", "Afrimoney"]
const PIECES: PieceType[] = ["Carte d’électeur", "Passeport", "Permis de conduire", "Carte de service"]

export type Ligne = { n: number; row?: ImportRow; erreurs: string[]; avertissements: string[]; existant?: string }

/* ---------- Lecture CSV ---------- */
function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, "")
  const first = text.split(/\r?\n/)[0] ?? ""
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : ","
  const rows: string[][] = []
  let cur = [""]
  let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur[cur.length - 1] += '"'; i++ }
      else if (ch === '"') q = false
      else cur[cur.length - 1] += ch
    } else if (ch === '"') q = true
    else if (ch === sep) cur.push("")
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++
      rows.push(cur)
      cur = [""]
    } else cur[cur.length - 1] += ch
  }
  if (cur.length > 1 || cur[0]) rows.push(cur)
  return rows.filter((r) => r.some((c) => c.trim()))
}

/* ---------- Lecture XLSX (archive ZIP + XML) ---------- */
async function inflate(data: Uint8Array) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf)
  const u8 = new Uint8Array(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error("Fichier Excel invalide (archive illisible)")
  const n = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  const out = new Map<string, Uint8Array>()
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const method = dv.getUint16(p + 10, true)
    const size = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true)
    const el = dv.getUint16(p + 30, true)
    const cl = dv.getUint16(p + 32, true)
    const off = dv.getUint32(p + 42, true)
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl))
    p += 46 + nl + el + cl
    if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name)) continue
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true)
    const raw = u8.subarray(start, start + size)
    out.set(name, method === 8 ? await inflate(raw) : raw)
  }
  return out
}

const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+/g, "")
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

async function parseXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf)
  const dec = new TextDecoder()
  const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml")
  const shared: string[] = []
  const ss = files.get("xl/sharedStrings.xml")
  if (ss) xml(dec.decode(ss)).querySelectorAll("si").forEach((si) => shared.push(Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "").join("")))
  const sheetName = [...files.keys()].filter((k) => k.includes("worksheets/")).sort()[0]
  if (!sheetName) throw new Error("Aucune feuille trouvée dans le classeur")
  const doc = xml(dec.decode(files.get(sheetName)!))
  const rows: string[][] = []
  doc.querySelectorAll("sheetData > row").forEach((r) => {
    const line: string[] = []
    r.querySelectorAll("c").forEach((c, i) => {
      const t = c.getAttribute("t")
      const v = c.getElementsByTagName("v")[0]?.textContent ?? ""
      const val = t === "s" ? shared[Number(v)] ?? "" : t === "inlineStr" ? Array.from(c.getElementsByTagName("t")).map((x) => x.textContent ?? "").join("") : v
      const idx = c.getAttribute("r") ? colIndex(c.getAttribute("r")!) : i
      line[idx] = val
    })
    rows.push(Array.from(line, (x) => x ?? ""))
  })
  return rows.filter((r) => r.some((c) => String(c).trim()))
}

export async function lireFichier(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer())
  if (/\.xls$/i.test(file.name)) throw new Error("Format .xls (Excel 97-2003) non pris en charge : enregistrez le fichier en .xlsx ou en CSV.")
  return parseCsv(await file.text())
}

const tel = (s: string) => {
  const d = s.replace(/\D/g, "")
  if (!d) return ""
  const local = d.startsWith("243") ? d.slice(3) : d.replace(/^0/, "")
  return local.length === 9 ? `+243 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}` : s.trim()
}
const cleTel = (s?: string) => (s ?? "").replace(/\D/g, "").slice(-9)
export const cleNom = (a: { nom: string; postnom: string; prenom: string }) => norm(`${a.nom} ${a.postnom} ${a.prenom}`)

/** Analyse les lignes : correspondance des colonnes, normalisation et contrôles (identifiant unique, homonymes, mobile money). */
export function analyser(rows: string[][], registre: Agent[]): { lignes: Ligne[]; colonnesManquantes: string[] } {
  const [head = [], ...data] = rows
  const h = head.map((x) => norm(String(x)))
  const idx = Object.fromEntries(COLONNES.map((c) => [c.key, h.findIndex((x) => c.alias.includes(x))])) as Record<keyof ImportRow, number>
  const colonnesManquantes = COLONNES.filter((c) => c.requis && idx[c.key] < 0).map((c) => c.label)
  if (colonnesManquantes.length) return { lignes: [], colonnesManquantes }

  const parId = new Map(registre.map((a) => [a.identifiant, a]))
  const parNom = new Map<string, Agent[]>()
  registre.forEach((a) => parNom.set(cleNom(a), [...(parNom.get(cleNom(a)) ?? []), a]))
  const parMomo = new Map(registre.filter((a) => a.mobileMoney).map((a) => [cleTel(a.mobileMoney), a]))
  const vusId = new Map<string, number>()
  const vusNom = new Map<string, string[]>()
  const vusMomo = new Map<string, string>()

  const lignes: Ligne[] = data.map((r, i) => {
    const get = (k: keyof ImportRow) => (idx[k] >= 0 ? String(r[idx[k]] ?? "").trim() : "")
    const erreurs: string[] = []
    const avertissements: string[] = []
    const identifiant = get("identifiant")
    const sx = norm(get("sexe"))
    const sexe = sx.startsWith("f") ? "F" : sx.startsWith("m") || sx.startsWith("h") ? "M" : null
    const fonctionTxt = norm(get("fonction"))
    const opTxt = norm(get("operateur"))
    const pieceTxt = norm(get("pieceType"))
    const row: ImportRow = {
      identifiant,
      nom: get("nom").toUpperCase() === get("nom") ? cap(get("nom")) : get("nom"),
      postnom: cap(get("postnom")),
      prenom: cap(get("prenom")),
      sexe: sexe ?? "M",
      telephone: tel(get("telephone")),
      mobileMoney: tel(get("mobileMoney")) || undefined,
      operateur: OPS.find((o) => norm(o) === opTxt || (opTxt && norm(o).startsWith(opTxt.split(" ")[0]))),
      pieceType: PIECES.find((p) => norm(p) === pieceTxt || (pieceTxt && norm(p).includes(pieceTxt.split(" ").slice(-1)[0]))),
      pieceNumero: get("pieceNumero") || undefined,
      nin: get("nin") || undefined,
      fonction: fonctionTxt ? FONCTION_MAP[fonctionTxt] : "recenseur",
      niveauEtude: get("niveauEtude") || undefined,
      commune: get("commune") || undefined,
    }
    if (!identifiant) erreurs.push("Identifiant manquant")
    if (!row.nom || !row.prenom) erreurs.push("Nom ou prénom manquant")
    if (!sexe) erreurs.push("Sexe non reconnu (F ou M)")
    if (cleTel(row.telephone).length !== 9) erreurs.push("Téléphone invalide")
    if (fonctionTxt && !row.fonction) erreurs.push(`Fonction inconnue : « ${get("fonction")} »`)
    if (identifiant) {
      if (vusId.has(identifiant)) erreurs.push(`Identifiant en double dans le fichier (ligne ${vusId.get(identifiant)})`)
      else vusId.set(identifiant, i + 2)
    }
    const existant = parId.get(identifiant)
    if (existant && cleNom(existant) !== cleNom(row)) avertissements.push(`Identifiant déjà attribué à ${existant.prenom} ${existant.nom} : la fiche sera mise à jour`)
    const k = cleNom(row)
    const homReg = (parNom.get(k) ?? []).filter((a) => a.identifiant !== identifiant)
    const homFic = (vusNom.get(k) ?? []).filter((x) => x !== identifiant)
    if (homReg.length || homFic.length)
      avertissements.push(`Homonyme : ${[...homReg.map((a) => `${a.identifiant} (registre)`), ...homFic.map((x) => `${x} (fichier)`)].join(", ")} — distingué par l’identifiant${row.mobileMoney ? ", le mobile money" : ""}${row.pieceNumero ? ", la pièce" : ""}${row.nin ? ", le NIN" : ""}`)
    vusNom.set(k, [...(vusNom.get(k) ?? []), identifiant])
    if (!row.pieceNumero && !row.nin) avertissements.push("Ni pièce d’identité ni NIN : identification à compléter")
    const mm = cleTel(row.mobileMoney)
    if (mm) {
      const autre = parMomo.get(mm)
      if ((autre && autre.identifiant !== identifiant) || (vusMomo.has(mm) && vusMomo.get(mm) !== identifiant))
        avertissements.push(`Numéro mobile money déjà utilisé par ${autre && autre.identifiant !== identifiant ? autre.identifiant : vusMomo.get(mm)} (unicité à valider)`)
      vusMomo.set(mm, identifiant)
    }
    return { n: i + 2, row: erreurs.length ? undefined : row, erreurs, avertissements, existant: existant?.id }
  })
  return { lignes, colonnesManquantes }
}

function cap(s: string) {
  return s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase())
}

/** Modèle CSV à transmettre au département chargé du recrutement. */
export function modeleCsv() {
  const head = COLONNES.map((c) => c.label).join(";")
  const ex = [
    "RCT-2026-30001;KABAMBA;Mujinga;Ruth;F;+243 81 234 5678;+243 81 234 5678;M-Pesa;Carte d’électeur;10293847561234;;Recenseur;Licence (Bac+5);Lemba",
    "RCT-2026-30002;KABAMBA;Mujinga;Ruth;F;+243 97 765 4321;+243 97 765 4321;Airtel Money;Passeport;OP4821733;NIN-552019384;Recenseur;Graduat (Bac+3);Matete",
  ]
  const blob = new Blob(["﻿" + [head, ...ex].join("\r\n")], { type: "text/csv;charset=utf-8" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = "modele-registre-agents-onip.csv"
  a.click()
  URL.revokeObjectURL(a.href)
}
