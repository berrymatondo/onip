"use client"

export type ExportFormat = "csv" | "xlsx" | "json" | "pdf"
export interface Column<T> {
  key: string
  label: string
  value: (row: T) => string | number | undefined | null
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")

function download(content: BlobPart, mime: string, filename: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/**
 * Exporte un tableau dans le format demandé.
 * - CSV : séparateur « ; » et BOM UTF-8 (ouverture directe dans Excel en français)
 * - Excel : classeur SpreadsheetML (XML Excel), types numériques conservés
 * - JSON : tableau d’objets, clés stables pour l’interopérabilité
 * - PDF : document imprimable mis en forme (enregistrer au format PDF)
 */
export function exportRows<T>(rows: T[], columns: Column<T>[], format: ExportFormat, opts: { name: string; title: string; subtitle?: string }) {
  const base = `onip-${opts.name}-${stamp()}`
  const matrix = rows.map((r) => columns.map((c) => c.value(r)))

  if (format === "csv") {
    const cell = (v: unknown) => {
      if (v === null || v === undefined) return ""
      const s = typeof v === "number" ? String(v).replace(".", ",") : String(v)
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const csv = [columns.map((c) => cell(c.label)).join(";"), ...matrix.map((r) => r.map(cell).join(";"))].join("\r\n")
    download("﻿" + csv, "text/csv;charset=utf-8", `${base}.csv`)
    return
  }

  if (format === "json") {
    const data = rows.map((r) => Object.fromEntries(columns.map((c) => [c.key, c.value(r) ?? null])))
    download(JSON.stringify({ source: "ONIP · Pilotage des campagnes d’adressage", jeu: opts.name, genereLe: new Date().toISOString(), lignes: data.length, data }, null, 2), "application/json", `${base}.json`)
    return
  }

  if (format === "xlsx") {
    const cell = (v: unknown, style?: string) =>
      typeof v === "number"
        ? `<Cell${style ? ` ss:StyleID="${style}"` : ""}><Data ss:Type="Number">${v}</Data></Cell>`
        : `<Cell${style ? ` ss:StyleID="${style}"` : ""}><Data ss:Type="String">${esc(String(v ?? ""))}</Data></Cell>`
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
<Style ss:ID="t"><Font ss:Bold="1" ss:Size="14" ss:Color="#0A2A6B"/></Style>
<Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0A2A6B" ss:Pattern="Solid"/></Style>
</Styles>
<Worksheet ss:Name="${esc(opts.name.slice(0, 30))}">
<Table>
${columns.map(() => `<Column ss:AutoFitWidth="1" ss:Width="120"/>`).join("")}
<Row>${cell(opts.title, "t")}</Row>
<Row>${cell(`${opts.subtitle ?? ""} — généré le ${new Date().toLocaleString("fr-FR")}`)}</Row>
<Row></Row>
<Row>${columns.map((c) => cell(c.label, "h")).join("")}</Row>
${matrix.map((r) => `<Row>${r.map((v) => cell(v)).join("")}</Row>`).join("\n")}
</Table>
</Worksheet>
</Workbook>`
    download(xml, "application/vnd.ms-excel", `${base}.xls`)
    return
  }

  // PDF : fenêtre d’impression mise en page (A4 paysage)
  const w = window.open("", "_blank", "width=1100,height=800")
  if (!w) return
  const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : esc(String(v ?? "")))
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(opts.title)}</title>
<style>
@page { size: A4 landscape; margin: 14mm; }
body { font: 10px/1.4 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0b1530; margin: 0; }
header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 3px solid #0a2a6b; padding-bottom: 8px; margin-bottom: 12px; }
.flag { height: 4px; background: linear-gradient(90deg,#0b7bff 0 70%,#f7d618 70% 80%,#ce1021 80% 90%,#0b7bff 90%); margin-bottom: 10px }
h1 { font-size: 16px; margin: 0; color: #0a2a6b } .s { color:#5a6680; font-size: 10px }
table { width: 100%; border-collapse: collapse; } th { background:#0a2a6b; color:#fff; text-align:left; padding:5px 6px; font-weight:600 }
td { padding: 4px 6px; border-bottom: 1px solid #e3e7ef } tr:nth-child(even) td { background:#f6f8fc }
td.n { text-align:right; font-variant-numeric: tabular-nums }
footer { margin-top: 10px; color:#5a6680; font-size: 9px; display:flex; justify-content:space-between }
</style></head><body>
<div class="flag"></div>
<header><div><div class="s">RÉPUBLIQUE DÉMOCRATIQUE DU CONGO · OFFICE NATIONAL D’IDENTIFICATION DE LA POPULATION</div><h1>${esc(opts.title)}</h1><div class="s">${esc(opts.subtitle ?? "")}</div></div>
<div class="s">${rows.length} ligne(s) · ${new Date().toLocaleString("fr-FR")}</div></header>
<table><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
<tbody>${matrix.map((r) => `<tr>${r.map((v) => `<td class="${typeof v === "number" ? "n" : ""}">${fmt(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<footer><span>Document généré par la plateforme de pilotage des campagnes d’adressage — données de démonstration</span><span>ONIP · Direction générale</span></footer>
<script>window.onload = () => setTimeout(() => window.print(), 250)</script>
</body></html>`)
  w.document.close()
}
