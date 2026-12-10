import { format, formatDistanceToNowStrict } from "date-fns"
import { fr } from "date-fns/locale"
import { deviseCourante } from "./devise"

export const DAY = 86_400_000

export function addDays(d: Date | string, n: number) {
  return new Date(new Date(d).getTime() + n * DAY)
}

export function startOfWeek(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  const dow = (x.getDay() + 6) % 7
  return new Date(x.getTime() - dow * DAY)
}

export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t.getTime() - y0.getTime()) / DAY + 1) / 7)
}

export function periodLabel(monday: Date) {
  const sun = addDays(monday, 6)
  return `${format(monday, "d MMM", { locale: fr })} – ${format(sun, "d MMM yyyy", { locale: fr })}`
}

const usdFmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
const usdFmt2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 })
const numFmt = new Intl.NumberFormat("fr-FR")
const dec = (n: number, d: number) => n.toFixed(d).replace(".", ",")

const usdTexte = (n: number, cents = false) => (cents ? usdFmt2 : usdFmt).format(n)
const cdfTexte = (n: number, taux: number) => `${numFmt.format(Math.round(n * taux))} CDF`

/** Montant (stocké en USD) affiché dans la devise choisie par l’utilisateur. Le franc congolais est arrondi à l’unité. */
export const fmtMontant = (n: number, cents = false) => {
  const { devise, taux } = deviseCourante()
  return devise === "CDF" ? cdfTexte(n, taux) : usdTexte(n, cents)
}
/** Équivalent dans l’autre devise (affiché en complément du montant principal). */
export const fmtEquivalent = (n: number) => {
  const { devise, taux } = deviseCourante()
  return devise === "CDF" ? usdTexte(n, true) : cdfTexte(n, taux)
}
/** Montant en dollars, quelle que soit la devise d’affichage (journal d’audit, références comptables). */
export const fmtUsd = usdTexte
/** Valeur numérique convertie dans la devise d’affichage (graphiques). */
export const versDevise = (n: number) => {
  const { devise, taux } = deviseCourante()
  return devise === "CDF" ? n * taux : n
}
export const symboleDevise = () => (deviseCourante().devise === "CDF" ? "CDF" : "$")

export const num = (n: number) => numFmt.format(Math.round(n))
export const pct = (n: number, d = 0) => `${(n * 100).toFixed(d).replace(".", ",")} %`

/** Montant abrégé (k, M, Md) dans la devise d’affichage. */
export function fmtCompact(n: number) {
  const v = versDevise(n)
  const s = symboleDevise()
  if (v >= 1_000_000_000) return `${dec(v / 1_000_000_000, 2)} Md ${s}`
  if (v >= 1_000_000) return `${dec(v / 1_000_000, v >= 100_000_000 ? 0 : 2)} M${s === "$" ? "$" : " CDF"}`
  if (v >= 10_000) return `${Math.round(v / 1000)} k${s === "$" ? "$" : " CDF"}`
  return fmtMontant(n)
}

/** Graduation d’axe : valeur en USD convertie et abrégée (ex. « 12k$ », « 34 M CDF »). */
export function fmtAxe(n: number) {
  const v = versDevise(n)
  const s = symboleDevise() === "$" ? "$" : " CDF"
  if (v >= 1_000_000) return `${dec(v / 1_000_000, v >= 10_000_000 ? 0 : 1)}M${s}`
  if (v >= 1000) return `${Math.round(v / 1000)}k${s}`
  return `${Math.round(v)}${s}`
}

export const fmtDate = (d: string | Date, f = "d MMM yyyy") => format(new Date(d), f, { locale: fr })
export const fromNow = (d: string | number | Date) => formatDistanceToNowStrict(new Date(d), { locale: fr, addSuffix: true })
export const daysBetween = (a: string | Date, b: string | Date) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / DAY)
