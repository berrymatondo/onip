/**
 * Graphiques des rapports, dessinés en SVG autonome (aucune dépendance) :
 * intégrés tels quels dans le PDF, convertis en PNG pour Word et Excel.
 */
import { BRAND, fmtInt, fmtNum, xmlEsc, type ChartSpec } from "./analyze"

const FONT = "Segoe UI, Helvetica Neue, Arial, sans-serif"
export const CHART_W = 560
export const CHART_H = 250

const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s)

function fmtVal(v: number, unit: ChartSpec["unit"], compact = false) {
  if (unit === "money") {
    if (compact && Math.abs(v) >= 10000) return `${fmtNum(Math.round(v / 100) / 10)} k$`
    return `${fmtInt(v)} $`
  }
  if (unit === "count") return fmtInt(v)
  return fmtNum(Math.round(v * 10) / 10)
}

function frame(inner: string, w = CHART_W, h = CHART_H) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}"><rect width="${w}" height="${h}" fill="#ffffff"/>${inner}</svg>`
}

/** Anneau + légende avec valeurs et parts. */
function donut(c: ChartSpec) {
  const total = c.data.reduce((a, d) => a + d.value, 0) || 1
  const cx = 120
  const cy = CHART_H / 2
  const R = 88
  const r = 56
  let a0 = -Math.PI / 2
  const arcs = c.data
    .map((d) => {
      const frac = d.value / total
      if (frac <= 0) return ""
      if (frac >= 0.9999) return `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${d.color}" stroke-width="${R - r}"/>`
      const a1 = a0 + frac * Math.PI * 2
      const large = a1 - a0 > Math.PI ? 1 : 0
      const p = (rad: number, ang: number) => `${(cx + rad * Math.cos(ang)).toFixed(2)} ${(cy + rad * Math.sin(ang)).toFixed(2)}`
      const path = `M ${p(R, a0)} A ${R} ${R} 0 ${large} 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 ${large} 0 ${p(r, a0)} Z`
      a0 = a1
      return `<path d="${path}" fill="${d.color}" stroke="#ffffff" stroke-width="2"/>`
    })
    .join("")
  const center = `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="22" font-weight="700" fill="${BRAND.ink}">${xmlEsc(fmtVal(total, c.unit, true))}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" fill="${BRAND.muted}">total</text>`
  const rowH = Math.min(30, (CHART_H - 30) / Math.max(1, c.data.length))
  const y0 = cy - (rowH * c.data.length) / 2 + rowH / 2
  const legend = c.data
    .map((d, i) => {
      const y = y0 + i * rowH
      const pct = Math.round((d.value / total) * 1000) / 10
      return `<rect x="250" y="${y - 6}" width="12" height="12" rx="3" fill="${d.color}"/><text x="270" y="${y + 4}" font-size="12" fill="${BRAND.ink}">${xmlEsc(short(d.label, 26))}</text><text x="${CHART_W - 14}" y="${y + 4}" text-anchor="end" font-size="12" font-weight="600" fill="${BRAND.ink}">${xmlEsc(fmtVal(d.value, c.unit))} <tspan fill="${BRAND.muted}" font-weight="400">· ${pct.toLocaleString("fr-FR")} %</tspan></text>`
    })
    .join("")
  return frame(arcs + center + legend)
}

/** Barres horizontales triées, valeur en bout de barre. */
function bars(c: ChartSpec) {
  const n = c.data.length
  const rowH = Math.min(34, (CHART_H - 16) / Math.max(1, n))
  const labelW = 150
  const valW = 92
  const x0 = labelW + 8
  const maxW = CHART_W - x0 - valW
  const max = Math.max(1, ...c.data.map((d) => d.value))
  const y0 = (CHART_H - rowH * n) / 2
  const body = c.data
    .map((d, i) => {
      const y = y0 + i * rowH
      const w = Math.max(2, (d.value / max) * maxW)
      const bh = Math.min(18, rowH * 0.62)
      return `<text x="${labelW}" y="${y + rowH / 2 + 4}" text-anchor="end" font-size="12" fill="${BRAND.ink}">${xmlEsc(short(d.label, 22))}</text><rect x="${x0}" y="${y + (rowH - bh) / 2}" width="${maxW}" height="${bh}" rx="${bh / 2}" fill="#EEF2F8"/><rect x="${x0}" y="${y + (rowH - bh) / 2}" width="${w.toFixed(1)}" height="${bh}" rx="${bh / 2}" fill="${d.color}"/><text x="${x0 + maxW + 8}" y="${y + rowH / 2 + 4}" font-size="12" font-weight="600" fill="${BRAND.ink}">${xmlEsc(fmtVal(d.value, c.unit))}</text>`
    })
    .join("")
  return frame(body)
}

/** Colonnes verticales avec grille légère. */
function columns(c: ChartSpec) {
  const n = c.data.length
  const left = 54
  const right = 12
  const top = 22
  const bottom = 30
  const ih = CHART_H - top - bottom
  const iw = CHART_W - left - right
  const raw = Math.max(1, ...c.data.map((d) => d.value))
  const step = Math.pow(10, Math.floor(Math.log10(raw)))
  const max = Math.ceil(raw / step) * step
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = top + ih - f * ih
      return `<line x1="${left}" x2="${CHART_W - right}" y1="${y}" y2="${y}" stroke="${f === 0 ? "#C9D1DE" : "#EDF0F5"}"/><text x="${left - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="${BRAND.muted}">${xmlEsc(fmtVal(max * f, c.unit, true))}</text>`
    })
    .join("")
  const slot = iw / Math.max(1, n)
  const bw = Math.min(38, slot * 0.62)
  const body = c.data
    .map((d, i) => {
      const h = (d.value / max) * ih
      const x = left + i * slot + (slot - bw) / 2
      const y = top + ih - h
      const lbl = n <= 12 || i % Math.ceil(n / 12) === 0 ? `<text x="${x + bw / 2}" y="${CHART_H - 12}" text-anchor="middle" font-size="10" fill="${BRAND.muted}">${xmlEsc(short(d.label, 8))}</text>` : ""
      const val = n <= 12 ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${BRAND.ink}">${xmlEsc(fmtVal(d.value, c.unit, true))}</text>` : ""
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="4" fill="${d.color}"/>${val}${lbl}`
    })
    .join("")
  return frame(grid + body)
}

export function chartSvg(c: ChartSpec) {
  return c.type === "donut" ? donut(c) : c.type === "column" ? columns(c) : bars(c)
}

/** Convertit un SVG en PNG (résolution doublée pour l’impression). */
export function svgToPng(svg: string, w = CHART_W, h = CHART_H, scale = 2): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = w * scale
      canvas.height = h * scale
      const ctx = canvas.getContext("2d")!
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob(async (b) => {
        if (!b) return reject(new Error("Conversion PNG impossible"))
        resolve(new Uint8Array(await b.arrayBuffer()))
      }, "image/png")
    }
    img.onerror = () => reject(new Error("SVG invalide"))
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
  })
}

/** Emblème ONIP (épingle d’adresse aux couleurs de la RDC), pour les en-têtes de rapport. */
export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="80" height="80"><defs><linearGradient id="rp" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#3b8dff"/><stop offset="1" stop-color="#0a3a9e"/></linearGradient></defs><path d="M20 4c-6.4 0-11.5 5-11.5 11.3C8.5 23.8 20 34 20 34s11.5-10.2 11.5-18.7C31.5 9 26.4 4 20 4z" fill="url(#rp)"/><circle cx="20" cy="15.5" r="4.6" fill="#fff"/><path d="M17.6 15.5h4.8M20 13.1v4.8" stroke="#0a2a6b" stroke-width="1.4" stroke-linecap="round"/><rect x="7" y="35.5" width="26" height="2.2" rx="1.1" fill="#f5c518"/><rect x="21" y="35.5" width="5" height="2.2" fill="#ce1021"/></svg>`
