import { format, formatDistanceToNowStrict } from "date-fns"
import { fr } from "date-fns/locale"
import { TAUX_CDF } from "./referentiels"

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

export const usd = (n: number, cents = false) => (cents ? usdFmt2 : usdFmt).format(n)
export const cdf = (n: number) => `${numFmt.format(Math.round(n * TAUX_CDF))} FC`
export const num = (n: number) => numFmt.format(Math.round(n))
export const pct = (n: number, d = 0) => `${(n * 100).toFixed(d).replace(".", ",")} %`

export function compactUsd(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(".", ",")} M$`
  if (n >= 10_000) return `${Math.round(n / 1000)} k$`
  return usd(n)
}

export const fmtDate = (d: string | Date, f = "d MMM yyyy") => format(new Date(d), f, { locale: fr })
export const fromNow = (d: string | number | Date) => formatDistanceToNowStrict(new Date(d), { locale: fr, addSuffix: true })
export const daysBetween = (a: string | Date, b: string | Date) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / DAY)
