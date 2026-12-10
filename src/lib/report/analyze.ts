/**
 * Analyse automatique d’un jeu de données exporté : type de chaque colonne, indicateurs clés,
 * graphiques pertinents et ligne de totaux. Partagée par les rapports PDF, Word et Excel.
 */

export type Cell = string | number | undefined | null
export type Kind = "money" | "percent" | "int" | "number" | "status" | "category" | "week" | "date" | "text"

export interface ColInfo {
  key: string
  label: string
  kind: Kind
}

export type Tone = "green" | "blue" | "amber" | "orange" | "red" | "violet" | "slate" | "navy"

export interface KpiItem {
  label: string
  value: string
  hint?: string
  tone: Tone
}

export interface ChartDatum {
  label: string
  value: number
  color: string
}

export interface ChartSpec {
  type: "donut" | "bar" | "column"
  title: string
  subtitle: string
  unit: "count" | "money" | "number"
  data: ChartDatum[]
}

export interface ReportMeta {
  name: string
  title: string
  subtitle?: string
  author?: string
}

export interface Report extends ReportMeta {
  generatedAt: Date
  cols: ColInfo[]
  matrix: Cell[][]
  kpis: KpiItem[]
  charts: ChartSpec[]
  totals: Cell[] | null
}

/* ------------------------------------------------------------ charte */

export const BRAND = {
  navy: "#0A2A6B",
  deep: "#050F2B",
  azure: "#0B6FE8",
  gold: "#F5C518",
  red: "#CE1021",
  ink: "#0B1530",
  muted: "#5A6680",
  line: "#E3E7EF",
  zebra: "#F6F8FC",
  tint: "#EEF3FB",
}

/** Palette catégorielle (validée daltonisme), dans l’ordre d’attribution. */
export const PALETTE = ["#2A78D6", "#EB6834", "#1BAF7A", "#EDA100", "#E87BA4", "#6B5BD2", "#0F9BB0", "#8A6D3B"]

export const TONES: Record<Tone, { fg: string; bg: string; solid: string }> = {
  green: { fg: "#0B7A4F", bg: "#E3F6EE", solid: "#1BAF7A" },
  blue: { fg: "#1D5FB8", bg: "#E5EFFC", solid: "#2A78D6" },
  amber: { fg: "#8A5A00", bg: "#FDF3DC", solid: "#EDA100" },
  orange: { fg: "#A6400F", bg: "#FDE9DF", solid: "#EB6834" },
  red: { fg: "#A50D1B", bg: "#FCE4E6", solid: "#CE1021" },
  violet: { fg: "#5B3FB5", bg: "#EEE9FB", solid: "#7C5CE0" },
  slate: { fg: "#4A5568", bg: "#EDF0F4", solid: "#8592A6" },
  navy: { fg: "#0A2A6B", bg: "#E6ECF7", solid: "#0A2A6B" },
}

/** Couleur sémantique d’un statut (zones, campagnes, lots, paiements, agents). */
export function statusTone(v: Cell): Tone | null {
  const s = String(v ?? "").toLowerCase().trim()
  if (!s) return null
  if (/échec|echec|rejet/.test(s)) return "red"
  if (/terminé|payé|paye\b|décaissé$|actif|clôturé|valid/.test(s)) return "green"
  if (/planifi/.test(s)) return "violet"
  if (/approuver/.test(s)) return "orange"
  if (/en cours|décaissement/.test(s)) return "blue"
  if (/préparation|attente|attester|à valider|à viser|suspendu/.test(s)) return "amber"
  if (/fin de contrat|brouillon|sorti/.test(s)) return "slate"
  return null
}

/* ------------------------------------------------------------ formats */

export const fmtInt = (n: number) => Math.round(n).toLocaleString("fr-FR")
export const fmtNum = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
export const fmtMoney = (n: number, cents = true) =>
  `${n.toLocaleString("fr-FR", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })} $US`
export const fmtPct = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`

/** Valeur affichée d’une cellule selon le type de sa colonne. */
export function fmtCell(v: Cell, kind: Kind): string {
  if (v === null || v === undefined || v === "") return ""
  if (typeof v === "number") {
    if (kind === "money") return fmtMoney(v)
    if (kind === "percent") return fmtPct(v)
    if (kind === "int") return fmtInt(v)
    return fmtNum(v)
  }
  return String(v)
}

export const isNumericKind = (k: Kind) => k === "money" || k === "percent" || k === "int" || k === "number"

/** Libellé sans l’unité entre parenthèses : « Net (USD) » → « Net ». */
export const bareLabel = (l: string) => l.replace(/\s*\((usd|%|\$us)\)\s*/i, "").trim()

/* ------------------------------------------------------------ analyse */

const MONEY = /usd|\$|montant|budget|payé|reste|\bnet\b|base|prime|forfait|retenue/i
const PERCENT = /\(%\)|couverture|taux/i
const NOT_CATEGORY = /nom|agent|matricule|t[ée]l[ée]phone|r[ée]f|action|objet|description|^r[èe]gle$|^code$|^lot$|zones|tablette|moyen|chef|p[ée]riode|semaine/i
// « Payé le », « Recruté le »… (pas « Rôle » : \b ne gère pas les lettres accentuées)
const DATE = /date|\sle$|^d[ée]but$|^fin$/i
const MONEY_PRIORITY = [/\bnet\b/i, /montant/i, /payé/i, /budget/i, /reste/i]
const COUNT_PRIORITY = [/ménages/i, /fiches/i, /agents|effectif|bénéficiaires/i, /jours/i, /adresses/i, /objectif/i]
const CAT_PRIORITY = [/mode/i, /campagne/i, /fonction/i, /opérateur/i, /rôle/i, /équipe|groupe/i, /province/i, /sexe/i]

function detect(label: string, values: Cell[], rows: number): Kind {
  const filled = values.filter((v) => v !== null && v !== undefined && v !== "")
  if (filled.length && filled.every((v) => typeof v === "number")) {
    if (PERCENT.test(label)) return "percent"
    if (MONEY.test(label)) return "money"
    return (filled as number[]).every((n) => Number.isInteger(n)) ? "int" : "number"
  }
  if (/semaine/i.test(label) && filled.every((v) => /^S\d+$/.test(String(v)))) return "week"
  if (/statut|état/i.test(label)) return "status"
  if (DATE.test(label) || (filled.length && filled.every((v) => /^\d{2}\/\d{2}\/\d{4}/.test(String(v))))) return "date"
  const distinct = new Set(filled.map(String)).size
  if (!NOT_CATEGORY.test(label) && distinct >= 1 && distinct <= 12 && (distinct <= Math.max(3, rows * 0.5) || rows <= 3)) return "category"
  return "text"
}

function pick<T extends { label: string }>(cols: T[], priority: RegExp[]) {
  for (const re of priority) {
    const c = cols.find((x) => re.test(x.label))
    if (c) return c
  }
  return cols[0]
}

/** Regroupe les valeurs d’une colonne : nombre de lignes ou somme d’une colonne numérique. */
function groupBy(matrix: Cell[][], ci: number, vi: number | null) {
  const m = new Map<string, number>()
  for (const r of matrix) {
    const k = String(r[ci] ?? "").trim() || "Non renseigné"
    const add = vi === null ? 1 : Number(r[vi]) || 0
    m.set(k, (m.get(k) ?? 0) + add)
  }
  return [...m.entries()].map(([label, value]) => ({ label, value }))
}

function topN(data: { label: string; value: number }[], n: number) {
  const sorted = [...data].sort((a, b) => b.value - a.value)
  if (sorted.length <= n) return sorted
  const rest = sorted.slice(n - 1).reduce((a, d) => a + d.value, 0)
  return [...sorted.slice(0, n - 1), { label: "Autres", value: rest }]
}

const colorize = (data: { label: string; value: number }[], semantic = false): ChartDatum[] =>
  data.map((d, i) => {
    const t = semantic ? statusTone(d.label) : null
    return { ...d, color: t ? TONES[t].solid : PALETTE[i % PALETTE.length] }
  })

export function analyze(matrix: Cell[][], columns: { key: string; label: string }[], meta: ReportMeta): Report {
  const rows = matrix.length
  const cols: ColInfo[] = columns.map((c, i) => ({ key: c.key, label: c.label, kind: detect(c.label, matrix.map((r) => r[i]), rows) }))
  const idx = (c?: ColInfo) => (c ? cols.indexOf(c) : -1)
  const sum = (ci: number) => matrix.reduce((a, r) => a + (Number(r[ci]) || 0), 0)

  const money = cols.filter((c) => c.kind === "money")
  const counts = cols.filter((c) => c.kind === "int")
  const pct = cols.filter((c) => c.kind === "percent")
  const status = cols.find((c) => c.kind === "status")
  const cats = cols.filter((c) => c.kind === "category")
  const week = cols.find((c) => c.kind === "week")
  const mainMoney = money.length ? pick(money, MONEY_PRIORITY) : undefined
  const mainCount = counts.length ? pick(counts, COUNT_PRIORITY) : undefined

  /* Indicateurs clés */
  const kpis: KpiItem[] = [{ label: "Enregistrements", value: fmtInt(rows), hint: meta.subtitle, tone: "navy" }]
  if (mainMoney) {
    kpis.push({ label: `${bareLabel(mainMoney.label)} — total`, value: fmtMoney(sum(idx(mainMoney)), false), hint: rows ? `moyenne ${fmtMoney(sum(idx(mainMoney)) / rows)}` : undefined, tone: "blue" })
  }
  if (status && rows) {
    const g = groupBy(matrix, idx(status), null)
    const good = g.filter((d) => statusTone(d.label) === "green").reduce((a, d) => a + d.value, 0)
    const bad = g.filter((d) => statusTone(d.label) === "red").reduce((a, d) => a + d.value, 0)
    const top = [...g].sort((a, b) => b.value - a.value)[0]
    const goodNames = g.filter((d) => statusTone(d.label) === "green").map((d) => d.label)
    if (good) kpis.push({ label: `${goodNames.slice(0, 2).join(" / ")} — part`, value: fmtPct((good / rows) * 100), hint: `${fmtInt(good)} sur ${fmtInt(rows)}${bad ? ` · ${fmtInt(bad)} en échec ou rejet` : ""}`, tone: "green" })
    else if (top) kpis.push({ label: `${bareLabel(status.label)} dominant`, value: top.label, hint: `${fmtInt(top.value)} sur ${fmtInt(rows)}`, tone: statusTone(top.label) ?? "amber" })
  }
  const second = money.find((c) => c !== mainMoney && /reste/i.test(c.label)) ?? money.find((c) => c !== mainMoney)
  if (kpis.length < 4 && second) kpis.push({ label: `${bareLabel(second.label)} — total`, value: fmtMoney(sum(idx(second)), false), tone: /reste/i.test(second.label) ? "amber" : "violet" })
  if (kpis.length < 4 && pct.length) {
    const p = pct[0]
    const vals = matrix.map((r) => Number(r[idx(p)])).filter((n) => !Number.isNaN(n))
    if (vals.length) kpis.push({ label: `${bareLabel(p.label)} moyenne`, value: fmtPct(vals.reduce((a, n) => a + n, 0) / vals.length), tone: "green" })
  }
  for (const c of [mainCount, ...counts.filter((x) => x !== mainCount)]) {
    if (kpis.length >= 4 || !c) break
    kpis.push({ label: `${bareLabel(c.label)} — total`, value: fmtInt(sum(idx(c))), tone: "orange" })
  }
  while (kpis.length < 4 && cats.length > kpis.length - 1) {
    const c = cats[kpis.length - 1]
    const g = groupBy(matrix, idx(c), null)
    kpis.push({ label: `${c.label} — valeurs distinctes`, value: fmtInt(g.length), hint: [...g].sort((a, b) => b.value - a.value).slice(0, 3).map((d) => d.label).join(", "), tone: "slate" })
  }

  /* Graphiques */
  const charts: ChartSpec[] = []
  if (status && rows) {
    charts.push({ type: "donut", title: `Répartition par ${bareLabel(status.label).toLowerCase()}`, subtitle: "Nombre d’enregistrements", unit: "count", data: colorize(topN(groupBy(matrix, idx(status), null), 7), true) })
  }
  if (week && mainMoney) {
    const data = groupBy(matrix, idx(week), idx(mainMoney)).sort((a, b) => Number(a.label.slice(1)) - Number(b.label.slice(1)))
    charts.push({ type: "column", title: `${bareLabel(mainMoney.label)} par semaine`, subtitle: "Montants en $US", unit: "money", data: data.map((d) => ({ ...d, color: PALETTE[0] })) })
  }
  const orderedCats = [...cats].sort((a, b) => {
    const r = (c: ColInfo) => { const i = CAT_PRIORITY.findIndex((re) => re.test(c.label)); return i < 0 ? 99 : i }
    return r(a) - r(b)
  })
  for (const c of orderedCats) {
    if (charts.length >= 3) break
    const vi = mainMoney ? idx(mainMoney) : null
    const g = groupBy(matrix, idx(c), vi)
    if (g.length < 2) continue
    charts.push({
      type: g.length <= 4 && !mainMoney ? "donut" : "bar",
      title: mainMoney ? `${bareLabel(mainMoney.label)} par ${c.label.toLowerCase()}` : `Répartition par ${c.label.toLowerCase()}`,
      subtitle: mainMoney ? "Montants en $US" : "Nombre d’enregistrements",
      unit: mainMoney ? "money" : "count",
      data: colorize(topN(g, 8)),
    })
  }
  // Peu de lignes à libellé unique (ex. une ligne par campagne) : comparaison directe.
  if (charts.length < 3 && rows >= 2 && rows <= 20) {
    const labelCol = cols.find((c) => (c.kind === "text" || c.kind === "category") && new Set(matrix.map((r) => r[cols.indexOf(c)])).size === rows && !/code|matricule|t[ée]l/i.test(c.label))
    const metrics = [mainMoney, mainCount, pct[0]].filter(Boolean) as ColInfo[]
    for (const m of metrics) {
      if (charts.length >= 3 || !labelCol) break
      const li = idx(labelCol)
      const mi = idx(m)
      charts.push({
        type: "bar",
        title: `${bareLabel(m.label)} par ${labelCol.label.toLowerCase()}`,
        subtitle: m.kind === "money" ? "Montants en $US" : m.kind === "percent" ? "En %" : "Valeurs",
        unit: m.kind === "money" ? "money" : "number",
        data: colorize(topN(matrix.map((r) => ({ label: String(r[li] ?? ""), value: Number(r[mi]) || 0 })), 10)),
      })
    }
  }

  /* Totaux */
  const hasNum = cols.some((c) => c.kind === "money" || c.kind === "int")
  const totals: Cell[] | null =
    hasNum && rows > 1
      ? cols.map((c, i) => {
          if (c.kind === "money") return Math.round(sum(i) * 100) / 100
          if (c.kind === "int" && !/objectif|code/i.test(c.label)) return sum(i)
          if (c.kind === "percent") {
            const vals = matrix.map((r) => Number(r[i])).filter((n) => !Number.isNaN(n))
            return vals.length ? Math.round((vals.reduce((a, n) => a + n, 0) / vals.length) * 10) / 10 : null
          }
          return null
        })
      : null
  if (totals) {
    const first = totals.findIndex((v) => v === null)
    if (first >= 0) totals[first] = rows > 1 ? `Total (${fmtInt(rows)})` : "Total"
  }

  return { ...meta, generatedAt: new Date(), cols, matrix, kpis: kpis.slice(0, 4), charts, totals }
}

export const xmlEsc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export const fmtDateTime = (d: Date) =>
  d.toLocaleString("fr-FR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
