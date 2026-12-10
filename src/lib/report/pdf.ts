/**
 * Rapport PDF : document HTML mis en page pour l’impression (A4), ouvert dans une nouvelle fenêtre
 * puis « Enregistrer au format PDF ». En-tête institutionnel, indicateurs, graphiques en couleurs,
 * tableau détaillé avec statuts colorés et totaux, pagination.
 */
import { BRAND, TONES, fmtCell, fmtDateTime, isNumericKind, statusTone, xmlEsc as esc, type Report } from "./analyze"
import { LOGO_SVG, chartSvg } from "./charts"

export function reportHtml(r: Report) {
  const landscape = r.cols.length > 7
  const kpis = r.kpis
    .map((k) => {
      const t = TONES[k.tone]
      return `<div class="kpi" style="--c:${t.solid};--bg:${t.bg}"><div class="kl">${esc(k.label)}</div><div class="kv">${esc(k.value)}</div>${k.hint ? `<div class="kh">${esc(k.hint)}</div>` : ""}</div>`
    })
    .join("")
  const charts = r.charts
    .map((c) => `<figure class="chart"><figcaption><b>${esc(c.title)}</b><span>${esc(c.subtitle)}</span></figcaption>${chartSvg(c).replace(/width="\d+" height="\d+"/, 'width="100%" height="auto"')}</figure>`)
    .join("")
  const head = r.cols.map((c) => `<th class="${isNumericKind(c.kind) ? "n" : ""}">${esc(c.label)}</th>`).join("")
  const body = r.matrix
    .map(
      (row) =>
        `<tr>${row
          .map((v, i) => {
            const c = r.cols[i]
            const txt = esc(fmtCell(v, c.kind))
            if (c.kind === "status" && txt) {
              const t = TONES[statusTone(v) ?? "slate"]
              return `<td><span class="pill" style="color:${t.fg};background:${t.bg}"><i style="background:${t.solid}"></i>${txt}</span></td>`
            }
            return `<td class="${isNumericKind(c.kind) ? "n" : ""}">${txt}</td>`
          })
          .join("")}</tr>`
    )
    .join("")
  const totals = r.totals
    ? `<tr class="tot">${r.totals.map((v, i) => `<td class="${isNumericKind(r.cols[i].kind) ? "n" : ""}">${esc(fmtCell(v, r.cols[i].kind))}</td>`).join("")}</tr>`
    : ""
  const when = fmtDateTime(r.generatedAt)

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(r.title)} — ONIP</title>
<style>
@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 14mm 12mm 16mm;
  @bottom-left { content: "ONIP · ${r.title.replace(/["\\<>]/g, "")}"; font: 8px Segoe UI, Arial, sans-serif; color: #5a6680; }
  @bottom-center { content: "Powered by Emergence RDC"; font: 8px Segoe UI, Arial, sans-serif; color: #5a6680; }
  @bottom-right { content: "Page " counter(page) " / " counter(pages); font: 8px Segoe UI, Arial, sans-serif; color: #5a6680; }
}
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 10px/1.45 "Segoe UI", "Helvetica Neue", Arial, sans-serif; color: ${BRAND.ink}; margin: 0; background: #fff; }
.toolbar { position: sticky; top: 0; display: flex; gap: 8px; justify-content: flex-end; padding: 10px 16px; background: #f1f4f9; border-bottom: 1px solid ${BRAND.line}; z-index: 5; }
.toolbar button { font: 600 12px inherit; padding: 8px 14px; border-radius: 8px; border: 0; background: ${BRAND.navy}; color: #fff; cursor: pointer; }
.toolbar button.alt { background: #fff; color: ${BRAND.navy}; border: 1px solid #c9d1de; }
.page { max-width: ${landscape ? "273mm" : "186mm"}; margin: 0 auto; padding: 18px 0 28px; }
.cover { position: relative; overflow: hidden; border-radius: 14px; background: linear-gradient(135deg, ${BRAND.navy}, ${BRAND.deep}); color: #fff; padding: 20px 24px 22px; }
.cover::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 5px; background: linear-gradient(90deg, #0b7bff 0 70%, ${BRAND.gold} 70% 82%, ${BRAND.red} 82% 90%, #0b7bff 90%); }
.cover .top { display: flex; align-items: center; gap: 12px; }
.cover .logo { width: 44px; height: 44px; border-radius: 10px; background: #fff; display: grid; place-items: center; }
.cover .logo svg { width: 34px; height: 34px; }
.org { font-size: 8.5px; letter-spacing: .14em; text-transform: uppercase; color: rgba(255,255,255,.72); }
.brand { font-size: 16px; font-weight: 800; letter-spacing: -.01em; } .brand b { color: ${BRAND.gold}; }
.cover h1 { margin: 16px 0 2px; font-size: 22px; line-height: 1.15; letter-spacing: -.01em; }
.cover .sub { color: rgba(255,255,255,.78); font-size: 11px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.meta span { background: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.18); border-radius: 999px; padding: 3px 10px; font-size: 9px; }
h2 { font-size: 12.5px; color: ${BRAND.navy}; margin: 22px 0 10px; display: flex; align-items: center; gap: 8px; break-after: avoid; }
h2::before { content: ""; width: 4px; height: 14px; border-radius: 2px; background: ${BRAND.azure}; }
h2 small { font-weight: 400; color: ${BRAND.muted}; font-size: 9.5px; }
.kpis { display: grid; grid-template-columns: repeat(${Math.max(1, r.kpis.length)}, 1fr); gap: 10px; }
.kpi { border: 1px solid ${BRAND.line}; border-top: 4px solid var(--c); border-radius: 10px; padding: 10px 12px; background: linear-gradient(180deg, var(--bg), #fff 70%); break-inside: avoid; }
.kl { font-size: 8.5px; text-transform: uppercase; letter-spacing: .08em; color: ${BRAND.muted}; font-weight: 600; }
.kv { font-size: 18px; font-weight: 800; margin-top: 4px; color: ${BRAND.ink}; letter-spacing: -.01em; }
.kh { font-size: 8.5px; color: ${BRAND.muted}; margin-top: 2px; }
.charts { display: grid; grid-template-columns: ${r.charts.length > 1 ? "1fr 1fr" : "1fr"}; gap: 10px; }
.chart { margin: 0; border: 1px solid ${BRAND.line}; border-radius: 10px; padding: 10px 12px 6px; break-inside: avoid; }
.chart figcaption { display: flex; flex-direction: column; margin-bottom: 4px; } .chart figcaption b { font-size: 10.5px; } .chart figcaption span { font-size: 8.5px; color: ${BRAND.muted}; }
.chart svg { display: block; }
table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: ${r.cols.length > 12 ? 8 : 9}px; }
thead { display: table-header-group; }
th { background: ${BRAND.navy}; color: #fff; text-align: left; padding: 6px 7px; font-weight: 600; white-space: nowrap; }
th:first-child { border-top-left-radius: 8px; } th:last-child { border-top-right-radius: 8px; }
td { padding: 5px 7px; border-bottom: 1px solid ${BRAND.line}; vertical-align: top; }
tbody tr:nth-child(even) td { background: ${BRAND.zebra}; }
tr { break-inside: avoid; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pill { display: inline-flex; align-items: center; gap: 4px; border-radius: 999px; padding: 1px 7px; font-weight: 600; font-size: .95em; white-space: nowrap; }
.pill i { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
tr.tot td { background: ${BRAND.tint} !important; font-weight: 700; border-top: 2px solid ${BRAND.navy}; border-bottom: 0; }
.sign { margin-top: 16px; display: flex; justify-content: space-between; color: ${BRAND.muted}; font-size: 8.5px; border-top: 1px solid ${BRAND.line}; padding-top: 8px; }
.sign b { color: ${BRAND.ink}; }
@media print { .toolbar { display: none; } .page { padding: 0; max-width: none; } }
</style></head><body>
<div class="toolbar"><button class="alt" onclick="window.close()">Fermer</button><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div>
<div class="page">
<section class="cover">
  <div class="top"><div class="logo">${LOGO_SVG}</div><div><div class="org">République démocratique du Congo · Office national d’identification de la population</div><div class="brand">ONIP<b>.</b> Pilotage des campagnes d’adressage</div></div></div>
  <h1>${esc(r.title)}</h1>
  ${r.subtitle ? `<div class="sub">${esc(r.subtitle)}</div>` : ""}
  <div class="meta"><span>Généré le ${esc(when)}</span>${r.author ? `<span>Par ${esc(r.author)}</span>` : ""}<span>${r.matrix.length.toLocaleString("fr-FR")} enregistrement(s)</span><span>Données de démonstration</span></div>
</section>
<h2>Synthèse <small>indicateurs calculés sur l’ensemble des lignes exportées</small></h2>
<div class="kpis">${kpis}</div>
${r.charts.length ? `<h2>Analyse graphique</h2><div class="charts">${charts}</div>` : ""}
<h2>Données détaillées <small>${r.matrix.length.toLocaleString("fr-FR")} ligne(s) · ${r.cols.length} colonne(s)</small></h2>
<table><thead><tr>${head}</tr></thead><tbody>${body}${totals}</tbody></table>
<div class="sign"><span>Document généré par la plateforme de pilotage des campagnes d’adressage de l’ONIP — ${esc(when)}</span><span>Powered by <b>Emergence RDC</b></span></div>
</div>
<script>window.addEventListener("load", () => setTimeout(() => window.print(), 400))</script>
</body></html>`
}

export function openPdf(r: Report) {
  const w = window.open("", "_blank", "width=1180,height=860")
  if (!w) return false
  w.document.write(reportHtml(r))
  w.document.close()
  return true
}
