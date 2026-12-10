/**
 * Rapport Word (.docx) écrit directement en OOXML : bandeau institutionnel, indicateurs,
 * graphiques en couleurs (images), tableau détaillé avec en-tête répété, statuts colorés et totaux,
 * en-tête et pied de page paginés avec la signature « Powered by Emergence RDC ».
 */
import { BRAND, TONES, fmtCell, fmtDateTime, isNumericKind, statusTone, xmlEsc as esc, type Report } from "./analyze"
import { CHART_H, CHART_W, LOGO_SVG, chartSvg, svgToPng } from "./charts"
import { zip } from "./zip"

const hex = (c: string) => c.replace("#", "").toUpperCase()
const EMU_PX = 9525

type RunOpts = { b?: boolean; color?: string; sz?: number; caps?: boolean; i?: boolean }
const rPr = (o: RunOpts = {}) =>
  `<w:rPr>${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.caps ? "<w:caps/>" : ""}${o.color ? `<w:color w:val="${hex(o.color)}"/>` : ""}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ""}</w:rPr>`
const run = (t: string, o?: RunOpts) => `<w:r>${rPr(o)}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`
type ParaOpts = { align?: "left" | "center" | "right"; before?: number; after?: number; style?: string; keepNext?: boolean }
const para = (runs: string, o: ParaOpts = {}) =>
  `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ""}${o.keepNext ? "<w:keepNext/>" : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 0}"/>${o.align ? `<w:jc w:val="${o.align === "left" ? "start" : o.align === "right" ? "end" : "center"}"/>` : ""}</w:pPr>${runs}</w:p>`

const shade = (c: string) => `<w:shd w:val="clear" w:color="auto" w:fill="${hex(c)}"/>`
const NO_BORDERS = `<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>`

function image(rid: string, id: number, wPx: number, hPx: number, name: string) {
  const cx = Math.round(wPx * EMU_PX)
  const cy = Math.round(hPx * EMU_PX)
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${esc(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${esc(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
}

export async function buildDocx(r: Report): Promise<Uint8Array> {
  const landscape = r.cols.length > 7
  const pageW = landscape ? 16838 : 11906
  const pageH = landscape ? 11906 : 16838
  const margin = 900
  const textW = pageW - margin * 2
  const when = fmtDateTime(r.generatedAt)

  // Images : logo + graphiques
  const media: { path: string; data: Uint8Array; rid: string }[] = []
  media.push({ path: "word/media/logo.png", data: await svgToPng(LOGO_SVG, 80, 80, 2), rid: "rIdLogo" })
  for (let i = 0; i < r.charts.length; i++) {
    media.push({ path: `word/media/chart${i + 1}.png`, data: await svgToPng(chartSvg(r.charts[i])), rid: `rIdChart${i + 1}` })
  }

  /* Bandeau de titre */
  const cover = `<w:tbl><w:tblPr><w:tblW w:w="${textW}" w:type="dxa"/>${NO_BORDERS}<w:tblCellMar><w:top w:w="220" w:type="dxa"/><w:left w:w="320" w:type="dxa"/><w:bottom w:w="220" w:type="dxa"/><w:right w:w="320" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${textW}"/></w:tblGrid>
<w:tr><w:tc><w:tcPr><w:tcW w:w="${textW}" w:type="dxa"/>${shade(BRAND.navy)}</w:tcPr>
${para(image("rIdLogo", 1, 40, 40, "Emblème ONIP") + run("   ONIP", { b: true, color: "#FFFFFF", sz: 30 }) + run(".", { b: true, color: BRAND.gold, sz: 30 }) + run("  Pilotage des campagnes d’adressage", { color: "#C8D6F0", sz: 20 }))}
${para(run("République démocratique du Congo · Office national d’identification de la population", { caps: true, color: "#AFC2E6", sz: 15 }), { before: 80 })}
${para(run(r.title, { b: true, color: "#FFFFFF", sz: 40 }), { before: 160 })}
${r.subtitle ? para(run(r.subtitle, { color: "#D5E0F5", sz: 21 }), { before: 40 }) : ""}
${para(run(`Généré le ${when}${r.author ? `  ·  Par ${r.author}` : ""}  ·  ${r.matrix.length.toLocaleString("fr-FR")} enregistrement(s)  ·  Données de démonstration`, { color: "#AFC2E6", sz: 16 }), { before: 120 })}
</w:tc></w:tr></w:tbl>`
  // Liseré aux couleurs de la RDC
  const flagCols: [number, string][] = [[0.7, "#0B7BFF"], [0.12, BRAND.gold], [0.08, BRAND.red], [0.1, "#0B7BFF"]]
  const flag = `<w:tbl><w:tblPr><w:tblW w:w="${textW}" w:type="dxa"/>${NO_BORDERS}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${flagCols.map(([f]) => `<w:gridCol w:w="${Math.round(textW * f)}"/>`).join("")}</w:tblGrid><w:tr><w:trPr><w:trHeight w:val="70" w:hRule="exact"/></w:trPr>${flagCols.map(([f, c]) => `<w:tc><w:tcPr><w:tcW w:w="${Math.round(textW * f)}" w:type="dxa"/>${shade(c)}</w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p></w:tc>`).join("")}</w:tr></w:tbl>`

  const h1 = (t: string, sub?: string) => para(run(t, { b: true, color: BRAND.navy, sz: 26 }) + (sub ? run(`   ${sub}`, { color: BRAND.muted, sz: 17 }) : ""), { style: "Titre1Rapport", before: 360, after: 140, keepNext: true })

  /* Indicateurs */
  const kw = Math.floor(textW / Math.max(1, r.kpis.length))
  const kpis = `<w:tbl><w:tblPr><w:tblW w:w="${textW}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:insideV w:val="single" w:sz="24" w:color="FFFFFF"/></w:tblBorders><w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:bottom w:w="140" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${r.kpis.map(() => `<w:gridCol w:w="${kw}"/>`).join("")}</w:tblGrid><w:tr>${r.kpis
    .map((k) => {
      const t = TONES[k.tone]
      return `<w:tc><w:tcPr><w:tcW w:w="${kw}" w:type="dxa"/><w:tcBorders><w:top w:val="single" w:sz="36" w:color="${hex(t.solid)}"/></w:tcBorders>${shade(t.bg)}</w:tcPr>${para(run(k.label, { caps: true, b: true, color: BRAND.muted, sz: 14 }))}${para(run(k.value, { b: true, color: BRAND.ink, sz: 32 }), { before: 60 })}${k.hint ? para(run(k.hint, { color: BRAND.muted, sz: 14 }), { before: 30 }) : ""}</w:tc>`
    })
    .join("")}</w:tr></w:tbl>`

  /* Graphiques : deux par ligne en paysage, un par ligne en portrait */
  const perRow = landscape ? 2 : 1
  const cellW = Math.floor(textW / perRow)
  const imgW = Math.min(landscape ? 410 : CHART_W, Math.floor((cellW - 240) / 15))
  const imgH = Math.round((imgW * CHART_H) / CHART_W)
  const chartCells = r.charts.map(
    (c, i) =>
      `<w:tc><w:tcPr><w:tcW w:w="${cellW}" w:type="dxa"/><w:tcBorders><w:top w:val="single" w:sz="6" w:color="${hex(BRAND.line)}"/><w:left w:val="single" w:sz="6" w:color="${hex(BRAND.line)}"/><w:bottom w:val="single" w:sz="6" w:color="${hex(BRAND.line)}"/><w:right w:val="single" w:sz="6" w:color="${hex(BRAND.line)}"/></w:tcBorders></w:tcPr>${para(run(c.title, { b: true, color: BRAND.ink, sz: 19 }), { before: 60 })}${para(run(c.subtitle, { color: BRAND.muted, sz: 15 }), { after: 60 })}${para(image(`rIdChart${i + 1}`, 10 + i, imgW, imgH, c.title), { align: "center", after: 60 })}</w:tc>`
  )
  const chartRows: string[] = []
  for (let i = 0; i < chartCells.length; i += perRow) {
    const cells = chartCells.slice(i, i + perRow)
    while (cells.length < perRow) cells.push(`<w:tc><w:tcPr><w:tcW w:w="${cellW}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`)
    chartRows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells.join("")}</w:tr>`)
  }
  const charts = r.charts.length
    ? `<w:tbl><w:tblPr><w:tblW w:w="${textW}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellSpacing w:w="60" w:type="dxa"/><w:tblCellMar><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${Array.from({ length: perRow }, () => `<w:gridCol w:w="${cellW}"/>`).join("")}</w:tblGrid>${chartRows.join("")}</w:tbl>`
    : ""

  /* Tableau détaillé */
  const sz = r.cols.length > 12 ? 13 : r.cols.length > 8 ? 15 : 17
  const cw = Math.floor(textW / r.cols.length)
  const border = `<w:tcBorders><w:bottom w:val="single" w:sz="4" w:color="${hex(BRAND.line)}"/></w:tcBorders>`
  const cell = (content: string, opts: { fill?: string; align?: "left" | "right"; extraBorders?: string } = {}) =>
    `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${opts.extraBorders ?? border}${opts.fill ? shade(opts.fill) : ""}</w:tcPr>${para(content, { align: opts.align })}</w:tc>`
  const headRow = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${r.cols.map((c) => cell(run(c.label, { b: true, color: "#FFFFFF", sz }), { fill: BRAND.navy, align: isNumericKind(c.kind) ? "right" : "left", extraBorders: "" })).join("")}</w:tr>`
  const bodyRows = r.matrix
    .map((row, ri) => {
      const zebra = ri % 2 === 1 ? BRAND.zebra : undefined
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row
        .map((v, i) => {
          const c = r.cols[i]
          const txt = fmtCell(v, c.kind)
          if (c.kind === "status" && txt) {
            const t = TONES[statusTone(v) ?? "slate"]
            return cell(run("● ", { color: t.solid, sz }) + run(txt, { b: true, color: t.fg, sz }), { fill: t.bg })
          }
          return cell(run(txt, { sz, color: BRAND.ink }), { fill: zebra, align: isNumericKind(c.kind) ? "right" : "left" })
        })
        .join("")}</w:tr>`
    })
    .join("")
  const totalRow = r.totals
    ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.totals.map((v, i) => cell(run(fmtCell(v, r.cols[i].kind), { b: true, sz, color: BRAND.navy }), { fill: BRAND.tint, align: isNumericKind(r.cols[i].kind) ? "right" : "left", extraBorders: `<w:tcBorders><w:top w:val="single" w:sz="12" w:color="${hex(BRAND.navy)}"/></w:tcBorders>` })).join("")}</w:tr>`
    : ""
  const table = `<w:tbl><w:tblPr><w:tblW w:w="${textW}" w:type="dxa"/><w:tblLayout w:type="autofit"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${r.cols.map(() => `<w:gridCol w:w="${cw}"/>`).join("")}</w:tblGrid>${headRow}${bodyRows}${totalRow}</w:tbl>`

  const sign = para(run("Document généré par la plateforme de pilotage des campagnes d’adressage de l’ONIP — ", { color: BRAND.muted, sz: 15 }) + run(when, { color: BRAND.muted, sz: 15 }), { before: 300 })

  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader"/><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="${pageW}" w:h="${pageH}"${landscape ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin + 200}" w:left="${margin}" w:header="420" w:footer="420" w:gutter="0"/></w:sectPr>`

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>
${cover}${flag}
${h1("Synthèse", "indicateurs calculés sur l’ensemble des lignes exportées")}${kpis}
${r.charts.length ? h1("Analyse graphique") + charts : ""}
${h1("Données détaillées", `${r.matrix.length.toLocaleString("fr-FR")} ligne(s) · ${r.cols.length} colonne(s)`)}${table}
${sign}
${sect}</w:body></w:document>`

  const header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="${hex(BRAND.line)}"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="${textW}"/></w:tabs><w:spacing w:after="0"/></w:pPr>${run("ONIP · Office national d’identification de la population", { b: true, color: BRAND.navy, sz: 15 })}<w:r><w:tab/></w:r>${run(r.title, { color: BRAND.muted, sz: 15 })}</w:p></w:hdr>`

  const field = (instr: string) => `<w:r>${rPr({ color: BRAND.muted, sz: 15 })}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr({ color: BRAND.muted, sz: 15 })}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${rPr({ color: BRAND.muted, sz: 15 })}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr({ color: BRAND.muted, sz: 15 })}<w:t>1</w:t></w:r><w:r>${rPr({ color: BRAND.muted, sz: 15 })}<w:fldChar w:fldCharType="end"/></w:r>`
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="${hex(BRAND.line)}"/></w:pBdr><w:tabs><w:tab w:val="center" w:pos="${Math.round(textW / 2)}"/><w:tab w:val="right" w:pos="${textW}"/></w:tabs><w:spacing w:after="0"/></w:pPr>${run(`Généré le ${when}`, { color: BRAND.muted, sz: 15 })}<w:r><w:tab/></w:r>${run("Powered by ", { color: BRAND.muted, sz: 15 })}${run("Emergence RDC", { b: true, color: BRAND.ink, sz: 15 })}<w:r><w:tab/></w:r>${run("Page ", { color: BRAND.muted, sz: 15 })}${field("PAGE")}${run(" / ", { color: BRAND.muted, sz: 15 })}${field("NUMPAGES")}</w:p></w:ftr>`

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:eastAsia="Segoe UI" w:cs="Segoe UI"/><w:sz w:val="19"/><w:szCs w:val="19"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Titre1Rapport"><w:name w:val="Titre de section (rapport)"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:pBdr><w:left w:val="single" w:sz="36" w:space="8" w:color="${hex(BRAND.azure)}"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="${hex(BRAND.navy)}"/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${media.map((m) => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.path.replace("word/", "")}"/>`).join("")}</Relationships>`

  const iso = r.generatedAt.toISOString().replace(/\.\d+Z$/, "Z")
  return await zip([
    { path: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { path: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { path: "docProps/core.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(r.title)}</dc:title><dc:subject>${esc(r.subtitle ?? "")}</dc:subject><dc:creator>${esc(r.author ?? "ONIP · Pilotage")}</dc:creator><cp:keywords>ONIP, adressage, rapport</cp:keywords><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>` },
    { path: "docProps/app.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>ONIP Pilotage — Powered by Emergence RDC</Application><Company>Office national d’identification de la population</Company></Properties>` },
    { path: "word/_rels/document.xml.rels", data: rels },
    { path: "word/document.xml", data: document },
    { path: "word/styles.xml", data: styles },
    { path: "word/settings.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>` },
    { path: "word/header1.xml", data: header },
    { path: "word/footer1.xml", data: footer },
    ...media.map((m) => ({ path: m.path, data: m.data })),
  ])
}
