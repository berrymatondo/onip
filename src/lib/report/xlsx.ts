/**
 * Classeur Excel (.xlsx, Office Open XML) :
 * - « Synthèse » : informations du rapport, indicateurs clés, graphiques en couleurs et leurs données ;
 * - « Données » : tableau mis en forme (en-tête figé, filtres, formats numériques, statuts colorés, totaux).
 */
import { BRAND, TONES, fmtDateTime, xmlEsc as esc, type Cell, type Kind, type Report, type Tone, statusTone, fmtCell } from "./analyze"
import { CHART_H, CHART_W, chartSvg, svgToPng } from "./charts"
import { zip } from "./zip"

const hex = (c: string) => "FF" + c.replace("#", "").toUpperCase()
const STATUS_TONES: Tone[] = ["green", "blue", "amber", "orange", "red", "violet", "slate"]

const colLetter = (i: number) => {
  let s = ""
  let n = i + 1
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/* Index des styles (cellXfs) */
const S = {
  title: 1, subtitle: 2, header: 3,
  text: 4, int: 5, money: 6, pct: 7, num: 8,
  zText: 9, zInt: 10, zMoney: 11, zPct: 12, zNum: 13,
  tText: 14, tInt: 15, tMoney: 16, tPct: 17, tNum: 18,
  kpiLabel: 19, kpiValue: 20, section: 21, status0: 22, metaLabel: 29, signature: 30,
}

function styleFor(kind: Kind, variant: "" | "z" | "t") {
  const base = kind === "money" ? "Money" : kind === "percent" ? "Pct" : kind === "int" ? "Int" : kind === "number" ? "Num" : "Text"
  const key = (variant === "" ? base.toLowerCase() : variant + base) as keyof typeof S
  return S[key]
}

function stylesXml() {
  const font = (o: { b?: boolean; sz?: number; color?: string; i?: boolean } = {}) =>
    `<font>${o.b ? "<b/>" : ""}${o.i ? "<i/>" : ""}<sz val="${o.sz ?? 10}"/><color rgb="${hex(o.color ?? BRAND.ink)}"/><name val="Segoe UI"/><family val="2"/></font>`
  const fonts = [
    font(),
    font({ b: true, color: "#FFFFFF" }),
    font({ b: true, sz: 18, color: BRAND.navy }),
    font({ color: BRAND.muted }),
    font({ b: true, color: BRAND.navy }),
    font({ b: true, sz: 15, color: BRAND.ink }),
    font({ b: true, sz: 9, color: BRAND.muted }),
    font({ b: true, sz: 12, color: BRAND.navy }),
    ...STATUS_TONES.map((t) => font({ b: true, color: TONES[t].fg })),
    font({ i: true, sz: 9, color: BRAND.muted }),
  ]
  const fill = (c: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${hex(c)}"/><bgColor indexed="64"/></patternFill></fill>`
  const fills = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`, fill(BRAND.navy), fill(BRAND.zebra), fill(BRAND.tint), ...STATUS_TONES.map((t) => fill(TONES[t].bg))]
  const borders = [
    `<border><left/><right/><top/><bottom/><diagonal/></border>`,
    `<border><left/><right/><top/><bottom style="thin"><color rgb="${hex(BRAND.line)}"/></bottom><diagonal/></border>`,
    `<border><left/><right/><top style="medium"><color rgb="${hex(BRAND.navy)}"/></top><bottom/><diagonal/></border>`,
  ]
  const xf = (o: { font?: number; fill?: number; border?: number; num?: number; align?: string }) =>
    `<xf numFmtId="${o.num ?? 0}" fontId="${o.font ?? 0}" fillId="${o.fill ?? 0}" borderId="${o.border ?? 0}" xfId="0"${o.num ? ' applyNumberFormat="1"' : ""}${o.font ? ' applyFont="1"' : ""}${o.fill ? ' applyFill="1"' : ""}${o.border ? ' applyBorder="1"' : ""}${o.align ? ` applyAlignment="1"><alignment ${o.align}/></xf>` : "/>"}`
  const v = 'vertical="center"'
  const cellXfs = [
    xf({}),
    xf({ font: 2, align: v }),
    xf({ font: 3, align: v }),
    xf({ font: 1, fill: 2, border: 1, align: `${v} wrapText="1"` }),
    // corps : texte, entier, montant, pourcentage, décimal
    xf({ border: 1, align: v }), xf({ border: 1, num: 164, align: v }), xf({ border: 1, num: 165, align: v }), xf({ border: 1, num: 166, align: v }), xf({ border: 1, num: 4, align: v }),
    // corps zébré
    xf({ border: 1, fill: 3, align: v }), xf({ border: 1, fill: 3, num: 164, align: v }), xf({ border: 1, fill: 3, num: 165, align: v }), xf({ border: 1, fill: 3, num: 166, align: v }), xf({ border: 1, fill: 3, num: 4, align: v }),
    // totaux
    xf({ font: 4, fill: 4, border: 2, align: v }), xf({ font: 4, fill: 4, border: 2, num: 164, align: v }), xf({ font: 4, fill: 4, border: 2, num: 165, align: v }), xf({ font: 4, fill: 4, border: 2, num: 166, align: v }), xf({ font: 4, fill: 4, border: 2, num: 4, align: v }),
    xf({ font: 6, align: v }),
    xf({ font: 5, align: v }),
    xf({ font: 7, align: v }),
    ...STATUS_TONES.map((_, i) => xf({ font: 8 + i, fill: 5 + i, border: 1, align: `${v} horizontal="center"` })),
    xf({ font: 4, align: v }),
    xf({ font: 8 + STATUS_TONES.length, align: v }),
  ]
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00&quot; $US&quot;"/><numFmt numFmtId="166" formatCode="0.0&quot; %&quot;"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${cellXfs.length}">${cellXfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}

const str = (ref: string, s: string, style = 0) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(s)}</t></is></c>`
const numCell = (ref: string, n: number, style = 0) => `<c r="${ref}" s="${style}"><v>${Number.isFinite(n) ? n : 0}</v></c>`
const anyCell = (ref: string, v: Cell, style: number) =>
  v === null || v === undefined || v === "" ? `<c r="${ref}" s="${style}"/>` : typeof v === "number" ? numCell(ref, v, style) : str(ref, String(v), style)

type Row = { r: number; ht?: number; cells: string[] }
const rowsXml = (rows: Row[]) => rows.map((x) => `<row r="${x.r}"${x.ht ? ` ht="${x.ht}" customHeight="1"` : ""}>${x.cells.join("")}</row>`).join("")

export async function buildXlsx(r: Report): Promise<Uint8Array> {
  const when = fmtDateTime(r.generatedAt)
  const nCols = r.cols.length
  const last = colLetter(nCols - 1)

  /* --------- Feuille « Données » --------- */
  const dRows: Row[] = [
    { r: 1, ht: 30, cells: [str("A1", r.title, S.title)] },
    { r: 2, cells: [str("A2", `${r.subtitle ? r.subtitle + " · " : ""}Généré le ${when}${r.author ? ` par ${r.author}` : ""} · ${r.matrix.length.toLocaleString("fr-FR")} ligne(s)`, S.subtitle)] },
    { r: 4, ht: 30, cells: r.cols.map((c, i) => str(`${colLetter(i)}4`, c.label, S.header)) },
  ]
  r.matrix.forEach((row, ri) => {
    const rn = 5 + ri
    const z = ri % 2 === 1 ? "z" : ""
    dRows.push({
      r: rn,
      cells: row.map((v, i) => {
        const c = r.cols[i]
        if (c.kind === "status") {
          const t = statusTone(v) ?? "slate"
          return anyCell(`${colLetter(i)}${rn}`, v, S.status0 + STATUS_TONES.indexOf(t as Tone))
        }
        return anyCell(`${colLetter(i)}${rn}`, v, styleFor(c.kind, z))
      }),
    })
  })
  const lastData = 4 + r.matrix.length
  if (r.totals) {
    const rn = lastData + 1
    dRows.push({ r: rn, ht: 20, cells: r.totals.map((v, i) => anyCell(`${colLetter(i)}${rn}`, v, styleFor(r.cols[i].kind, "t"))) })
  }
  const sigRow = lastData + (r.totals ? 3 : 2)
  dRows.push({ r: sigRow, cells: [str(`A${sigRow}`, "Document généré par la plateforme de pilotage des campagnes d’adressage de l’ONIP — Powered by Emergence RDC", S.signature)] })

  const widths = r.cols.map((c, i) => {
    const sample = r.matrix.slice(0, 300).map((row) => fmtCell(row[i], c.kind).length)
    return Math.min(48, Math.max(9, Math.ceil(Math.max(c.label.length * 0.9, ...sample) * 1.12) + 2))
  })
  const dataSheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="${hex(BRAND.azure)}"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}${Math.max(sigRow, 4)}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rowsXml(dRows)}</sheetData>${r.matrix.length ? `<autoFilter ref="A4:${last}${lastData}"/>` : ""}<mergeCells count="2"><mergeCell ref="A1:${last}1"/><mergeCell ref="A2:${last}2"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${nCols > 7 ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddHeader>&amp;L&amp;"Segoe UI,Bold"&amp;9 ONIP · ${esc(r.title)}&amp;R&amp;9 ${esc(when)}</oddHeader><oddFooter>&amp;L&amp;8 Powered by Emergence RDC&amp;R&amp;8 Page &amp;P / &amp;N</oddFooter></headerFooter></worksheet>`

  /* --------- Feuille « Synthèse » --------- */
  const sRows: Row[] = [
    { r: 1, ht: 30, cells: [str("A1", r.title, S.title)] },
    { r: 2, cells: [str("A2", "Office national d’identification de la population · Pilotage des campagnes d’adressage", S.subtitle)] },
    { r: 4, ht: 20, cells: [str("A4", "Informations", S.section)] },
  ]
  const meta: [string, string][] = [
    ["Rapport", r.title],
    ["Périmètre", r.subtitle ?? "—"],
    ["Généré le", when],
    ["Par", r.author ?? "—"],
    ["Enregistrements", r.matrix.length.toLocaleString("fr-FR")],
    ["Source", "Plateforme ONIP Pilotage — données de démonstration"],
  ]
  meta.forEach(([k, v], i) => sRows.push({ r: 5 + i, cells: [str(`A${5 + i}`, k, S.metaLabel), str(`B${5 + i}`, v, 0)] }))
  let rn = 5 + meta.length + 1
  sRows.push({ r: rn, ht: 20, cells: [str(`A${rn}`, "Indicateurs clés", S.section)] })
  rn++
  for (const k of r.kpis) {
    sRows.push({ r: rn, ht: 24, cells: [str(`A${rn}`, k.label.toUpperCase(), S.kpiLabel), str(`B${rn}`, k.value, S.kpiValue), str(`C${rn}`, k.hint ?? "", S.subtitle)] })
    rn++
  }
  for (const c of r.charts) {
    rn++
    sRows.push({ r: rn, ht: 20, cells: [str(`A${rn}`, c.title, S.section)] })
    rn++
    sRows.push({ r: rn, cells: [str(`A${rn}`, "Libellé", S.header), str(`B${rn}`, c.unit === "money" ? "Montant" : c.unit === "count" ? "Nombre" : "Valeur", S.header), str(`C${rn}`, "Part", S.header)] })
    rn++
    const total = c.data.reduce((a, d) => a + d.value, 0) || 1
    c.data.forEach((d, i) => {
      const z = i % 2 === 1
      sRows.push({
        r: rn,
        cells: [
          str(`A${rn}`, d.label, z ? S.zText : S.text),
          numCell(`B${rn}`, Math.round(d.value * 100) / 100, c.unit === "money" ? (z ? S.zMoney : S.money) : c.unit === "count" ? (z ? S.zInt : S.int) : z ? S.zNum : S.num),
          numCell(`C${rn}`, Math.round((d.value / total) * 1000) / 10, z ? S.zPct : S.pct),
        ],
      })
      rn++
    })
  }
  rn += 2
  sRows.push({ r: rn, cells: [str(`A${rn}`, "Powered by Emergence RDC", S.signature)] })

  // Graphiques (images) à droite des tableaux, à partir de la colonne E.
  const images: Uint8Array[] = []
  for (const c of r.charts) images.push(await svgToPng(chartSvg(c)))
  const EMU = 9525
  const anchors = images
    .map(
      (_, i) =>
        `<xdr:oneCellAnchor><xdr:from><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${3 + i * 15}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${CHART_W * EMU}" cy="${CHART_H * EMU}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Graphique ${i + 1}" descr="${esc(r.charts[i].title)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${CHART_W * EMU}" cy="${CHART_H * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln w="9525"><a:solidFill><a:srgbClr val="E3E7EF"/></a:solidFill></a:ln></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
    )
    .join("")
  const hasImages = images.length > 0
  const summarySheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="${hex(BRAND.navy)}"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:C${rn}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0" tabSelected="1"/></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="2" width="26" customWidth="1"/><col min="3" max="3" width="34" customWidth="1"/><col min="4" max="4" width="3" customWidth="1"/></cols><sheetData>${rowsXml(sRows)}</sheetData><mergeCells count="2"><mergeCell ref="A1:C1"/><mergeCell ref="A2:C2"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L&amp;8 Powered by Emergence RDC&amp;R&amp;8 Page &amp;P / &amp;N</oddFooter></headerFooter>${hasImages ? '<drawing r:id="rId1"/>' : ""}</worksheet>`

  const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`

  const iso = r.generatedAt.toISOString().replace(/\.\d+Z$/, "Z")
  const dataName = "Données"
  return await zip([
    { path: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hasImages ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { path: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { path: "docProps/core.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(r.title)}</dc:title><dc:creator>${esc(r.author ?? "ONIP · Pilotage")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>` },
    { path: "docProps/app.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>ONIP Pilotage — Powered by Emergence RDC</Application><Company>Office national d’identification de la population</Company></Properties>` },
    { path: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Synthèse" sheetId="1" r:id="rId1"/><sheet name="${dataName}" sheetId="2" r:id="rId2"/></sheets>${r.matrix.length ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'${dataName}'!$A$4:$${last}$${lastData}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="1">'${dataName}'!$4:$4</definedName></definedNames>` : ""}</workbook>` },
    { path: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { path: "xl/styles.xml", data: stylesXml() },
    { path: "xl/worksheets/sheet1.xml", data: summarySheet },
    { path: "xl/worksheets/sheet2.xml", data: dataSheet },
    ...(hasImages
      ? [
          { path: "xl/worksheets/_rels/sheet1.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>` },
          { path: "xl/drawings/drawing1.xml", data: drawing },
          { path: "xl/drawings/_rels/drawing1.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${images.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/chart${i + 1}.png"/>`).join("")}</Relationships>` },
          ...images.map((data, i) => ({ path: `xl/media/chart${i + 1}.png`, data })),
        ]
      : []),
  ])
}
