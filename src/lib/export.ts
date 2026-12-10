"use client"

import { analyze, type ReportMeta } from "./report/analyze"

export type ExportFormat = "xlsx" | "docx" | "pdf" | "csv" | "json"
export interface Column<T> {
  key: string
  label: string
  value: (row: T) => string | number | undefined | null
}

export const FORMAT_INFO: Record<ExportFormat, { label: string; hint: string }> = {
  xlsx: { label: "Excel", hint: "synthèse + graphiques" },
  docx: { label: "Word", hint: "rapport mis en page" },
  pdf: { label: "PDF", hint: "rapport imprimable" },
  csv: { label: "CSV", hint: "données brutes" },
  json: { label: "JSON", hint: "interopérabilité" },
}
export const FORMAT_ORDER: ExportFormat[] = ["xlsx", "docx", "pdf", "csv", "json"]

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
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/**
 * Exporte un tableau dans le format demandé.
 * - Excel (.xlsx) : feuille « Synthèse » (indicateurs, graphiques et leurs données) + feuille « Données » mise en forme
 * - Word (.docx) : rapport complet (bandeau, indicateurs, graphiques, tableau détaillé, pagination)
 * - PDF : même rapport mis en page pour l’impression (« Enregistrer au format PDF »)
 * - CSV : séparateur « ; » et BOM UTF-8 (ouverture directe dans Excel en français)
 * - JSON : métadonnées, description des colonnes et tableau d’objets (clés stables)
 */
export async function exportRows<T>(rows: T[], columns: Column<T>[], format: ExportFormat, opts: ReportMeta) {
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

  const report = analyze(matrix, columns, opts)

  if (format === "json") {
    const data = matrix.map((r) => Object.fromEntries(columns.map((c, i) => [c.key, r[i] ?? null])))
    const payload = {
      source: "ONIP · Pilotage des campagnes d’adressage",
      jeu: opts.name,
      titre: opts.title,
      perimetre: opts.subtitle ?? null,
      auteur: opts.author ?? null,
      genereLe: report.generatedAt.toISOString(),
      lignes: data.length,
      colonnes: report.cols.map((c) => ({ cle: c.key, libelle: c.label, type: c.kind })),
      indicateurs: report.kpis.map((k) => ({ libelle: k.label, valeur: k.value, detail: k.hint ?? null })),
      data,
    }
    download(JSON.stringify(payload, null, 2), "application/json", `${base}.json`)
    return
  }

  if (format === "pdf") {
    const { openPdf } = await import("./report/pdf")
    if (!openPdf(report)) throw new Error("La fenêtre du rapport a été bloquée par le navigateur. Autorisez les fenêtres surgissantes.")
    return
  }

  if (format === "docx") {
    const { buildDocx } = await import("./report/docx")
    const bytes = await buildDocx(report)
    download(bytes as BlobPart, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", `${base}.docx`)
    return
  }

  const { buildXlsx } = await import("./report/xlsx")
  const bytes = await buildXlsx(report)
  download(bytes as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${base}.xlsx`)
}
