/* ONIP Pilotage — film promotionnel.
 * Composition entièrement déterministe : window.seek(t) dessine l’image à l’instant t (secondes).
 * Les temps de chaque scène et de chaque phrase viennent de timeline.js (calé sur la voix off).
 */
const TL = window.TL
const $scenes = document.getElementById("scenes")

/* ---------- utilitaires ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const E = {
  lin: (t) => t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  out5: (t) => 1 - Math.pow(1 - t, 5),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  expo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  back: (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) },
  in: (t) => t * t * t,
}
/** Progression 0→1 entre a et a+d avec une courbe. */
const P = (t, a, d, e = E.out) => e(clamp((t - a) / Math.max(1e-6, d)))
/** Visible entre a et b avec fondu d’entrée / sortie. */
const env = (t, a, b, fi = 0.45, fo = 0.4) => Math.min(P(t, a, fi), 1 - P(t, b - fo, fo, E.inOut))
function rng(seed) {
  let a = seed
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const fmt = (n) => Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ")
function el(html, parent) {
  const d = document.createElement("div")
  d.innerHTML = html.trim()
  const n = d.firstElementChild
  if (parent) parent.appendChild(n)
  return n
}
/** Positionne un élément : opacité, translation, échelle, rotations, flou. */
function put(n, { o = 1, x = 0, y = 0, z = 0, s = 1, r = 0, rx = 0, ry = 0, b = 0 } = {}) {
  n.style.opacity = o
  n.style.visibility = o <= 0.002 ? "hidden" : "visible"
  if (o <= 0.002) return
  n.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${r}deg) scale(${s})`
  n.style.filter = b > 0.25 ? `blur(${b}px)` : "none"
}
/** Apparition « pop » (rebond) entre tIn et tOut. */
function pop(n, t, tIn, tOut = 1e9, { dy = 34, s0 = 0.7, x = 0, y = 0 } = {}) {
  const pi = P(t, tIn, 0.55, E.back), oi = P(t, tIn, 0.25), po = P(t, tOut, 0.35, E.inOut)
  put(n, { o: oi * (1 - po), x, y: y + (1 - P(t, tIn, 0.55)) * dy - po * 24, s: lerp(s0, 1, pi) * lerp(1, 0.9, po), b: (1 - oi) * 10 + po * 8 })
}

/* ---------- calage sur la voix ---------- */
function when(id, phrase, after = false) {
  const s = TL.scenes[id]
  const i = s.text.indexOf(phrase)
  if (i < 0) { console.warn("phrase introuvable", id, phrase); return s.v0 }
  const idx = after ? i + phrase.length : i
  const se = s.sent.find((x) => idx >= x.c0 && idx <= x.c1) || s.sent[s.sent.length - 1]
  const f = (idx - se.c0) / Math.max(1, se.c1 - se.c0)
  return s.v0 + se.t0 + f * (se.t1 - se.t0)
}
const CUES = []
const cue = (type, t, gain = 1) => CUES.push({ type, t: +t.toFixed(3), gain })
window.CUES = CUES

/* ---------- écrans (captures de l’application) ---------- */
function screen(parent, { layers, w, h, url = "", kind = "win", left, top }) {
  const n = document.createElement("div")
  n.className = kind
  n.innerHTML =
    (kind === "win"
      ? `<div class="bar"><i></i><i></i><i></i><div class="url">🔒 <b>ONIP</b>&nbsp;Pilotage <span style="opacity:.55">&nbsp;/ ${url}</span></div></div>`
      : `<div class="cam"></div>`) + `<div class="vp" style="width:${w}px;height:${h}px"></div><div class="shine"></div>`
  n.style.left = left + "px"
  n.style.top = top + "px"
  parent.appendChild(n)
  const vp = n.querySelector(".vp")
  const imgs = layers.map((name) => {
    const im = new Image()
    im.src = `shots/${name}.png`
    const [iw, ih] = TL.img[name]
    im.style.width = iw + "px"
    im.style.height = ih + "px"
    vp.appendChild(im)
    return { im, iw, ih, name, x: 0, y: 0, s: 1 }
  })
  const overlay = el(`<div style="position:absolute;inset:0;pointer-events:none"></div>`, vp)
  const spot = el(`<div class="spot" style="opacity:0"></div>`, vp)
  const shine = n.querySelector(".shine")
  return {
    n, vp, imgs, overlay, w, h,
    topCy(z = 1, li = 0) { const L = imgs[li]; return h / 2 / (L.ih * (w / L.iw) * z) },
    setCam(c) {
      for (const L of imgs) {
        const s = (w / L.iw) * c.z, sw = L.iw * s, sh = L.ih * s
        L.s = s
        L.x = clamp(w / 2 - c.cx * sw, w - sw, 0)
        L.y = clamp(h / 2 - c.cy * sh, h - sh, 0)
        L.im.style.transform = `translate(${L.x}px,${L.y}px) scale(${s})`
      }
    },
    rect([x0, y0, x1, y1], li = 0) { const L = imgs[li]; return { x: L.x + x0 * L.iw * L.s, y: L.y + y0 * L.ih * L.s, w: (x1 - x0) * L.iw * L.s, h: (y1 - y0) * L.ih * L.s } },
    point([fx, fy], li = 0) { const L = imgs[li]; return { x: L.x + fx * L.iw * L.s, y: L.y + fy * L.ih * L.s } },
    setSpot(r, o) {
      if (!r || o <= 0.003) { spot.style.opacity = 0; return }
      const p = 14
      spot.style.opacity = o
      spot.style.left = r.x - p + "px"; spot.style.top = r.y - p + "px"
      spot.style.width = r.w + 2 * p + "px"; spot.style.height = r.h + 2 * p + "px"
    },
    layer(i, o, clip = "") { imgs[i].im.style.opacity = o; imgs[i].im.style.clipPath = clip },
    shine(p) { shine.style.opacity = p > 0 && p < 1 ? 1 : 0; shine.style.transform = `translateX(${lerp(-110, 110, p)}%)` },
  }
}
/** Piste de caméra : suite de mouvements {t, d, cx, cy, z}. */
function camTrack(keys) {
  return (t) => {
    let c = { cx: keys[0].cx, cy: keys[0].cy, z: keys[0].z }
    for (let i = 1; i < keys.length; i++) {
      const k = keys[i]
      const p = P(t, k.t, k.d || 1.15, k.e || E.inOut)
      if (p <= 0) break
      c = { cx: lerp(c.cx, k.cx, p), cy: lerp(c.cy, k.cy, p), z: lerp(c.z, k.z, p) }
    }
    return c
  }
}
/** Projecteurs successifs : [{t, t2, r}] (r en fractions de l’image). */
function spotTrack(S, spots) {
  return (t) => {
    let best = null, o = 0
    for (const sp of spots) {
      const e = env(t, sp.t, sp.t2, 0.35, 0.3)
      if (e > o) { o = e; best = sp }
    }
    S.setSpot(best ? S.rect(best.r) : null, o)
  }
}
/** Légende en bas à gauche, qui change au fil de la voix. */
function captions(root, items, { left = 110, top = 930, light = false } = {}) {
  const nodes = items.map((it) =>
    el(`<div class="chip ${light ? "light" : ""}" style="left:${left}px;top:${top}px"><span class="ic" style="background:${it.bg || "rgba(77,163,255,.2)"}">${it.icon || "●"}</span>${it.text}</div>`, root),
  )
  return (t) => items.forEach((it, i) => pop(nodes[i], t, it.t, it.t2 ?? (items[i + 1] ? items[i + 1].t - 0.05 : 1e9), { dy: 30, s0: 0.82 }))
}

/* ---------- scènes ---------- */
const scenes = []
function scene(id, build, opts = {}) {
  const root = el(`<div class="scene" id="s-${id}"></div>`, $scenes)
  const s = TL.scenes[id]
  const obj = { id, root, start: s.start, end: s.end, ...opts }
  obj.render = build(root, s, obj)
  scenes.push(obj)
}
const LOGO = `<svg viewBox="0 0 40 40" width="100%" height="100%"><defs><linearGradient id="pinG" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#5aa6ff"/><stop offset="1" stop-color="#0a3a9e"/></linearGradient></defs>
<path d="M20 4c-6.4 0-11.5 5-11.5 11.3C8.5 23.8 20 34 20 34s11.5-10.2 11.5-18.7C31.5 9 26.4 4 20 4z" fill="url(#pinG)"/><circle cx="20" cy="15.5" r="4.6" fill="#fff"/>
<path d="M17.6 15.5h4.8M20 13.1v4.8" stroke="#0a2a6b" stroke-width="1.4" stroke-linecap="round"/><rect x="7" y="35.5" width="26" height="2.2" rx="1.1" fill="#f5c518"/><rect x="21" y="35.5" width="5" height="2.2" fill="#ce1021"/></svg>`

/* 1. Accroche : la masse des ménages et des agents, puis la question. */
scene("hook", (root, s) => {
  const cv = el(`<canvas class="full" width="1920" height="1080"></canvas>`, root)
  const g = cv.getContext("2d")
  const T0 = when("hook", "Des centaines"), T1 = when("hook", "Des milliers"), T2 = when("hook", "Et chaque jour"), T3 = when("hook", "où en sommes"), T4 = when("hook", "vraiment")
  const R = rng(42)
  const gauss = () => R() + R() + R() - 1.5
  const centers = Array.from({ length: 11 }, () => ({ x: 360 + R() * 1200, y: 230 + R() * 620, sp: 60 + R() * 130 }))
  const pts = []
  for (let i = 0; i < 1900; i++) {
    let x, y
    if (R() < 0.72) { const c = centers[Math.floor(R() * centers.length)]; x = c.x + gauss() * c.sp * 1.6; y = c.y + gauss() * c.sp * 1.1 }
    else { const k = R(); x = 200 + k * 1520; y = 540 + Math.sin(k * 7 + (i % 3)) * 230 + gauss() * 30 } // « routes »
    const late = R() < 0.25
    pts.push({ x, y, r: 1.1 + R() * 1.6, ta: late ? T1 + R() * (T2 - T1) : T0 - 0.5 + Math.pow(R(), 0.8) * (T1 - T0 + 0.2) })
  }
  const pins = Array.from({ length: 70 }, () => { const p = pts[Math.floor(R() * pts.length)]; return { x: p.x, y: p.y, td: T1 + 0.1 + R() * Math.max(0.5, T2 - T1 - 0.7) } })
  pins.forEach((p) => cue("tick", p.td + 0.4, 0.12))
  cue("riser", T3 - 1.6, 0.6)
  cue("hit", T4 - 0.05, 0.9)

  const l0 = el(`<div class="abs center" style="top:380px"><div class="heading" style="font-size:150px;text-shadow:0 10px 60px rgba(0,0,0,.6)"><span id="hkN">0</span></div><div style="font-size:40px;font-weight:600;color:rgba(255,255,255,.8);margin-top:10px">ménages à adresser</div></div>`, root)
  const hkN = l0.querySelector("#hkN")
  const l1 = el(`<div class="abs center" style="top:400px"><div class="heading" style="font-size:118px">Des milliers <span class="gold">d’agents</span></div><div style="font-size:42px;font-weight:600;color:rgba(255,255,255,.8);margin-top:18px">sur le terrain, chaque jour</div></div>`, root)
  const l2a = el(`<div class="abs center eyebrow" style="top:330px">Chaque jour, une même question</div>`, root)
  const l2b = el(`<div class="abs center heading" style="top:410px;font-size:132px">Où en sommes-nous,</div>`, root)
  const l2c = el(`<div class="abs center heading gold" style="top:570px;font-size:168px">vraiment ?</div>`, root)

  return (t) => {
    const z = lerp(1, 1.2, P(t, s.start, s.end - s.start, E.lin))
    cv.style.transform = `scale(${z}) rotate(${lerp(-1.5, 1.5, P(t, s.start, s.end - s.start, E.lin))}deg)`
    g.clearRect(0, 0, 1920, 1080)
    const dim = 1 - 0.7 * P(t, T3 - 0.4, 0.9)
    g.globalCompositeOperation = "lighter"
    for (const p of pts) {
      const a = P(t, p.ta, 0.5) * dim
      if (a <= 0.01) continue
      g.fillStyle = `rgba(60,140,255,${a * 0.16})`
      g.beginPath(); g.arc(p.x, p.y, p.r * 3.4, 0, 6.283); g.fill()
      g.fillStyle = `rgba(205,232,255,${a * 0.85})`
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill()
    }
    g.globalCompositeOperation = "source-over"
    for (const p of pins) {
      const a = P(t, p.td, 0.2) * dim
      if (a <= 0.01) continue
      const y = lerp(p.y - 160, p.y, P(t, p.td, 0.5, E.back))
      const ring = P(t, p.td + 0.42, 0.7)
      if (ring > 0 && ring < 1) { g.strokeStyle = `rgba(245,197,24,${(1 - ring) * 0.7 * dim})`; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, ring * 34, ring * 12, 0, 0, 6.283); g.stroke() }
      g.fillStyle = `rgba(245,197,24,${a})`
      g.beginPath(); g.arc(p.x, y - 17, 9, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(p.x, y); g.closePath(); g.fill()
      g.fillStyle = `rgba(5,15,43,${a})`; g.beginPath(); g.arc(p.x, y - 17, 3.4, 0, 6.283); g.fill()
    }
    // textes
    put(l0, { o: env(t, T0 - 0.15, T1 - 0.05, 0.5, 0.35), y: (1 - P(t, T0 - 0.15, 0.7)) * 40 - P(t, T1 - 0.4, 0.4) * 30, s: lerp(0.94, 1, P(t, T0, 3, E.lin)), b: (1 - P(t, T0 - 0.15, 0.5)) * 14 + P(t, T1 - 0.4, 0.4) * 12 })
    hkN.textContent = fmt(224304 * P(t, T0 - 0.1, Math.max(0.8, T1 - T0 - 0.5), E.out5))
    put(l1, { o: env(t, T1, T2 - 0.05, 0.45, 0.35), y: (1 - P(t, T1, 0.6)) * 40, s: lerp(1.06, 1, P(t, T1, 0.8)), b: (1 - P(t, T1, 0.4)) * 12 + P(t, T2 - 0.4, 0.4) * 12 })
    put(l2a, { o: env(t, T2, s.end + 1, 0.5, 0.3) * (1 - 0.5 * P(t, T4, 0.4)), y: (1 - P(t, T2, 0.6)) * 20 })
    put(l2b, { o: P(t, T3 - 0.1, 0.4), y: (1 - P(t, T3 - 0.1, 0.6)) * 50 - P(t, T4, 0.5) * 30, b: (1 - P(t, T3 - 0.1, 0.4)) * 14, s: lerp(1, 0.92, P(t, T4, 0.5)) })
    const pc = P(t, T4 - 0.05, 0.5, E.back)
    put(l2c, { o: P(t, T4 - 0.05, 0.15), s: lerp(1.7, 1, pc), b: (1 - P(t, T4 - 0.05, 0.25)) * 18, y: 0 })
    // glitch RVB sur « vraiment ? »
    const gl = 1 - P(t, T4, 0.7)
    const j = gl > 0.02 ? Math.sin(t * 93) * 10 * gl : 0
    l2c.style.textShadow = gl > 0.02 ? `${j}px 0 rgba(255,40,80,.75), ${-j}px 0 rgba(40,200,255,.75), 0 0 60px rgba(245,197,24,.5)` : "0 0 60px rgba(245,197,24,.45)"
  }
}, { noIn: true })

/* 2. Titre : révélation du logo et de la promesse. */
scene("titre", (root, s) => {
  const R0 = s.v0 - 0.15
  cue("impact", R0, 1)
  const rays = el(`<div class="abs" style="left:460px;top:-210px;width:1000px;height:1000px;border-radius:50%;background:conic-gradient(from 0deg, transparent 0 8%, rgba(77,163,255,.22) 10%, transparent 13% 30%, rgba(245,197,24,.14) 33%, transparent 36% 55%, rgba(77,163,255,.2) 58%, transparent 62% 80%, rgba(77,163,255,.16) 84%, transparent 88%);filter:blur(10px)"></div>`, root)
  const rings = [0, 1, 2].map(() => el(`<div class="abs" style="left:810px;top:140px;width:300px;height:300px;border-radius:50%;border:3px solid rgba(120,190,255,.8);box-shadow:0 0 40px rgba(77,163,255,.6)"></div>`, root))
  const logo = el(`<div class="abs" style="left:845px;top:160px;width:230px;height:230px;filter:drop-shadow(0 20px 50px rgba(11,111,232,.7))">${LOGO}</div>`, root)
  const word = el(`<div class="abs center heading" style="top:420px;font-size:200px;letter-spacing:-.04em"></div>`, root)
  const letters = ["O", "N", "I", "P", "."].map((c) => el(`<span class="word ${c === "." ? "gold" : ""}">${c}</span>`, word))
  const eb = el(`<div class="abs center eyebrow" style="top:660px;font-size:30px;letter-spacing:.5em;color:#cfe3ff">Pilotage · Adressage</div>`, root)
  const stripe = el(`<div class="abs stripe" style="left:600px;top:718px;width:720px"></div>`, root)
  const tag = el(`<div class="abs center" style="top:775px;font-size:50px;font-weight:600"></div>`, root)
  const words = [["Une vision", null], ["claire,", "claire"], ["fiable", "fiable"], ["et en", null], ["temps réel.", "temps réel"]].map(([w, k]) => ({ n: el(`<span class="word" style="margin:0 10px">${w}</span>`, tag), k }))
  const tw = words.map((w, i) => (w.k ? when("titre", w.k) : i === 0 ? when("titre", "La plateforme") : when("titre", w.k || (i === 3 ? "fiable" : "claire")) + 0.25))
  const sub = el(`<div class="abs center" style="top:860px;font-size:30px;color:rgba(255,255,255,.7)">pour chaque campagne d’adressage</div>`, root)
  const Tsub = when("titre", "de chaque campagne")
  return (t) => {
    put(rays, { o: P(t, R0, 1.2) * 0.9, r: t * 9, s: lerp(0.6, 1.1, P(t, R0, 2.5)) })
    rings.forEach((r, i) => { const p = P(t, R0 + i * 0.16, 1.5, E.out); put(r, { o: (1 - p) * (p > 0 ? 1 : 0), s: lerp(0.4, 3.6, p) }) })
    put(logo, { o: P(t, R0, 0.2), s: lerp(0.15, 1, P(t, R0, 0.9, E.back)), y: -P(t, R0 + 3, 1.2) * 10, r: lerp(-25, 0, P(t, R0, 0.9)) })
    letters.forEach((n, i) => { const a = R0 + 0.25 + i * 0.08; put(n, { o: P(t, a, 0.3), y: (1 - P(t, a, 0.7, E.back)) * 90, b: (1 - P(t, a, 0.4)) * 16 }) })
    put(eb, { o: P(t, R0 + 0.8, 0.5), y: (1 - P(t, R0 + 0.8, 0.6)) * 20 })
    eb.style.letterSpacing = lerp(1.1, 0.5, P(t, R0 + 0.8, 1.6)) + "em"
    put(stripe, { o: P(t, R0 + 0.9, 0.3) })
    stripe.style.transform = `scaleX(${P(t, R0 + 0.9, 1.1, E.inOut)})`
    words.forEach((w, i) => {
      put(w.n, { o: P(t, tw[i] - 0.1, 0.3), y: (1 - P(t, tw[i] - 0.1, 0.5)) * 30, b: (1 - P(t, tw[i] - 0.1, 0.3)) * 10 })
      if (w.k) w.n.style.color = P(t, tw[i], 0.3) > 0.5 ? "#f5c518" : "#fff"
    })
    put(sub, { o: P(t, Tsub - 0.1, 0.4), y: (1 - P(t, Tsub - 0.1, 0.5)) * 20 })
  }
})

/* 3. Tableau de bord. */
scene("dashboard", (root, s) => {
  const rig = el(`<div class="rig"></div>`, root)
  const S = screen(rig, { layers: ["dash-dga"], w: 1500, h: 845, url: "tableau-de-bord", left: 210, top: 92 })
  const Tm = when("dashboard", "Ménages recensés"), Ta = when("dashboard", "avancement"), Tb = when("dashboard", "budget engagé"), Tal = when("dashboard", "alertes du terrain"),
    Tc = when("dashboard", "Chaque indicateur"), Tp = when("dashboard", "de la commune")
  const cam = camTrack([
    { cx: 0.5, cy: S.topCy(1), z: 1 },
    { t: s.v0 + 1.1, d: 2.2, cx: 0.52, cy: S.topCy(1.08), z: 1.08 },
    { t: Tm - 0.45, cx: 0.47, cy: 0.17, z: 1.75 },
    { t: Ta - 0.35, cx: 0.62, cy: 0.27, z: 1.45 },
    { t: Tb - 0.35, cx: 0.76, cy: 0.17, z: 1.75 },
    { t: Tal - 0.35, cx: 0.58, cy: 0.905, z: 1.55 },
    { t: Tc - 0.35, d: 1.4, cx: 0.58, cy: 0.5, z: 1.3 },
    { t: Tp - 0.1, d: 2.4, cx: 0.58, cy: 0.49, z: 1.18 },
  ])
  const spots = spotTrack(S, [
    { t: Tm, t2: Ta - 0.2, r: [0.38, 0.136, 0.578, 0.204] },
    { t: Ta, t2: Tb - 0.2, r: [0.72, 0.213, 0.979, 0.378] },
    { t: Tb, t2: Tal - 0.2, r: [0.786, 0.136, 0.979, 0.204] },
    { t: Tal, t2: Tc - 0.2, r: [0.45, 0.836, 0.71, 0.985] },
    { t: Tc + 0.3, t2: s.end + 1, r: [0.18, 0.386, 0.979, 0.607] },
  ])
  const cap = captions(root, [
    { t: Tm, text: "Ménages recensés", icon: "🏠" },
    { t: Ta, text: "Avancement vs objectifs", icon: "📈" },
    { t: Tb, text: "Budget engagé", icon: "💵" },
    { t: Tal, text: "Alertes du terrain", icon: "⚠️" },
    { t: Tc, text: "Campagne par campagne", icon: "🗂️" },
    { t: Tp, text: "Commune · Ville · Province", icon: "📍" },
  ])
  ;[Tm, Ta, Tb, Tal, Tc, Tp].forEach((x) => cue("pop", x, 0.5))
  return (t) => {
    const p = P(t, s.start - 0.4, 1.7, E.expo)
    const drift = Math.sin((t - s.start) * 0.4)
    put(S.n, { rx: lerp(34, 6, p) + drift * 0.8, ry: lerp(-18, -2.5, p) + drift * 2, y: lerp(280, 0, p), s: lerp(0.74, 0.97, p), z: 0 })
    S.setCam(cam(t))
    spots(t)
    S.shine(P(t, s.start + 0.6, 1.4, E.inOut))
    cap(t)
  }
})

/* 4. Zones et statuts. */
scene("zones", (root, s) => {
  const rig = el(`<div class="rig"></div>`, root)
  const S = screen(rig, { layers: ["campagne-kin02"], w: 1320, h: 743, url: "campagnes / Limete", left: 520, top: 150 })
  const Tz = when("zones", "découpée en zones"), Tp = when("zones", "En préparation"), Tc = when("zones", "en cours"), Tf = when("zones", "terminée"),
    Ts = when("zones", "le superviseur met à jour"), Td = when("zones", "la Direction le voit")
  const cam = camTrack([
    { cx: 0.5, cy: S.topCy(1), z: 1 },
    { t: Tz - 0.35, cx: 0.42, cy: 0.6, z: 1.85 },
    { t: Ts - 0.3, cx: 0.52, cy: 0.56, z: 1.3 },
    { t: Td - 0.3, cx: 0.36, cy: 0.29, z: 1.75 },
  ])
  const spots = spotTrack(S, [
    { t: Tz + 0.2, t2: Ts - 0.1, r: [0.184, 0.42, 0.66, 0.79] },
    { t: Td, t2: s.end + 1, r: [0.181, 0.22, 0.376, 0.36] },
  ])
  const pills = [
    ["En préparation", "#eda100", Tp],
    ["En cours", "#2f6fde", Tc],
    ["Terminée", "#1f9d68", Tf],
  ].map(([txt, c, tt], i) => ({ n: el(`<div class="chip" style="left:90px;top:${300 + i * 118}px;font-size:34px;padding:20px 32px 20px 22px"><span class="dot" style="background:${c};box-shadow:0 0 22px ${c};width:22px;height:22px"></span>${txt}</div>`, root), tt }))
  const title = el(`<div class="abs heading" style="left:90px;top:150px;font-size:58px;width:420px">Zone par zone.</div>`, root)
  const t1 = el(`<div class="toast" style="left:1300px;top:70px"><div class="av">PN</div><div><div class="t1">Patrick Nsimba · Superviseur</div><div class="t2">Fleuve → Terminée</div></div><div class="ok">✓</div></div>`, root)
  const t2 = el(`<div class="toast" style="left:1300px;top:200px"><div class="av" style="background:#0b6fe8">DG</div><div><div class="t1">Direction générale · à l’instant</div><div class="t2">Tableau de bord à jour</div></div><div class="ok" style="background:#0b6fe8">↻</div></div>`, root)
  cue("notif", Ts + 0.25, 0.7); cue("notif", Td + 0.15, 0.7)
  pills.forEach((p) => cue("pop", p.tt, 0.5))
  return (t) => {
    const p = P(t, s.start - 0.4, 1.6, E.expo)
    const drift = Math.sin((t - s.start) * 0.35)
    put(S.n, { x: lerp(560, 0, p), ry: lerp(-30, -6, p) + drift * 1.5, rx: 4, s: lerp(0.85, 1, p) })
    S.setCam(cam(t))
    spots(t)
    put(title, { o: P(t, s.v0 - 0.2, 0.5), y: (1 - P(t, s.v0 - 0.2, 0.6)) * 30 })
    pills.forEach((pl) => pop(pl.n, t, pl.tt, 1e9, { dy: 0, s0: 0.6, x: (1 - P(t, pl.tt, 0.5)) * -60 }))
    pop(t1, t, Ts + 0.2, 1e9, { dy: 0, s0: 0.85, x: (1 - P(t, Ts + 0.2, 0.6, E.out5)) * 420 })
    pop(t2, t, Td + 0.1, 1e9, { dy: 0, s0: 0.85, x: (1 - P(t, Td + 0.1, 0.6, E.out5)) * 420 })
  }
})

/* 5. La vraie carte de Kinshasa. */
scene("carte", (root, s) => {
  const rig = el(`<div class="rig"></div>`, root)
  const S = screen(rig, { layers: ["zones-agent", "zones-agent-sat", "zones-agent-select"], w: 1380, h: 776, kind: "tablet", left: 242, top: 150 })
  const Tk = when("carte", "vraie carte de Kinshasa"), Tsat = when("carte", "vue satellite"), Tg = when("carte", "géolocalisation"), Tx = when("carte", "il sait exactement"), Tr = when("carte", "ce qu'il lui reste")
  const cam = camTrack([
    { cx: 0.5, cy: 0.5, z: 1 },
    { t: Tk - 0.5, d: 1.4, cx: 0.58, cy: 0.5, z: 1.27 },
    { t: Tsat, d: 3, cx: 0.6, cy: 0.5, z: 1.4 },
    { t: Tx - 0.2, d: 1.2, cx: 0.86, cy: 0.6, z: 2.05 },
  ])
  const spots = spotTrack(S, [{ t: Tr - 0.1, t2: s.end + 1, r: [0.806, 0.495, 0.955, 0.705] }])
  const label = el(`<div class="abs" style="left:250px;top:46px"><div class="eyebrow" style="color:#9ccaff">Kinshasa · RDC</div><div style="font-family:'JetBrains Mono',monospace;font-size:22px;color:rgba(255,255,255,.6);margin-top:8px">4°19′ S — 15°18′ E</div></div>`, root)
  const gps = el(`<div class="abs" style="width:0;height:0"></div>`, S.overlay)
  const radar = [0, 1, 2].map(() => el(`<div class="abs" style="left:-70px;top:-70px;width:140px;height:140px;border-radius:50%;border:3px solid rgba(11,111,232,.85);background:rgba(11,111,232,.12)"></div>`, gps))
  const dot = el(`<div class="abs" style="left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:#0b6fe8;border:5px solid #fff;box-shadow:0 0 0 6px rgba(11,111,232,.3),0 6px 16px rgba(0,0,0,.4)"></div>`, gps)
  const cap = captions(root, [
    { t: Tk, text: "Carte réelle de Kinshasa", icon: "🗺️" },
    { t: Tsat, text: "Vue satellite", icon: "🛰️" },
    { t: Tg, text: "Géolocalisation", icon: "📍" },
    { t: Tx, text: "Ses zones, son avancement", icon: "✅" },
  ], { top: 968 })
  cue("whoosh", Tsat - 0.1, 0.5); cue("ping", Tg + 0.1, 0.8); cue("ping", Tg + 1.1, 0.5)
  return (t) => {
    const p = P(t, s.start - 0.4, 1.7, E.expo)
    const drift = Math.sin((t - s.start) * 0.3)
    put(S.n, { y: lerp(420, 0, p), rx: lerp(42, 9, p) + drift * 0.8, r: lerp(-7, -1.5, p), s: lerp(0.8, 0.95, p), ry: drift * 2 })
    S.setCam(cam(t))
    // satellite : révélation circulaire
    const rs = P(t, Tsat - 0.1, 1.1, E.inOut)
    S.layer(1, rs > 0 ? 1 : 0, `circle(${rs * 120}% at 58% 50%)`)
    S.layer(2, P(t, Tx - 0.25, 0.6))
    S.layer(0, 1)
    spots(t)
    put(label, { o: env(t, Tk - 0.2, s.end + 1, 0.5), y: (1 - P(t, Tk - 0.2, 0.6)) * 20 })
    // GPS
    const pt = S.point([0.53, 0.47])
    gps.style.left = pt.x + "px"; gps.style.top = pt.y + "px"
    const go = env(t, Tg - 0.1, Tx, 0.3, 0.3)
    gps.style.opacity = go
    radar.forEach((r, i) => { const ph = ((t - Tg + i * 0.45) % 1.35) / 1.35; put(r, { o: t > Tg - 0.1 ? (1 - ph) * 0.9 : 0, s: lerp(0.2, 1.6, ph) }) })
    put(dot, { o: 1, s: lerp(0.3, 1, P(t, Tg - 0.1, 0.5, E.back)) })
    cap(t)
  }
})

/* 6. Équipes, superviseurs et fiche agent. */
scene("rh", (root, s) => {
  const rig = el(`<div class="rig"></div>`, root)
  const A = screen(rig, { layers: ["campagne-kin02"], w: 1180, h: 664, url: "campagnes / Limete", left: 670, top: 200 })
  const B = screen(rig, { layers: ["agent-fiche"], w: 1500, h: 845, url: "agents / Héritier Lukusa Mpoyi", left: 210, top: 92 })
  const Tt = when("rh", "organisés en équipes"), Tsup = when("rh", "pilotée par un superviseur"), TF = when("rh", "Fiche individuelle"),
    Tpr = when("rh", "productivité"), Tpe = when("rh", "présence"), Teq = when("rh", "équipement"), Tsim = when("rh", "devient simple")
  A.setCam({ cx: 0.58, cy: 0.885, z: 1.22 })
  const camB = camTrack([
    { cx: 0.58, cy: 0.14, z: 1.3 },
    { t: Tpr - 0.35, cx: 0.4, cy: 0.21, z: 1.7 },
    { t: Teq - 0.35, cx: 0.36, cy: 0.37, z: 1.7 },
    { t: Tsim - 0.2, d: 1.6, cx: 0.55, cy: B.topCy(1), z: 1 },
  ])
  const spotsB = spotTrack(B, [
    { t: Tpr, t2: Tpe - 0.15, r: [0.181, 0.162, 0.375, 0.256] },
    { t: Tpe, t2: Teq - 0.15, r: [0.385, 0.162, 0.578, 0.256] },
    { t: Teq, t2: Tsim - 0.1, r: [0.181, 0.272, 0.438, 0.472] },
  ])
  // Organigramme : agents → équipes → superviseur
  const org = el(`<div class="abs org" style="left:40px;top:150px;width:600px;height:760px"></div>`, root)
  const svg = el(`<svg class="abs" width="600" height="760" style="left:0;top:0;overflow:visible"></svg>`, org)
  const teams = [[120, 420], [300, 420], [480, 420]]
  const supN = el(`<div class="node glass heading" style="left:300px;top:160px;font-size:30px;border:2px solid #f5c518;padding:18px 26px">Superviseur<div style="font-family:Geist;font-weight:500;font-size:18px;color:rgba(255,255,255,.7);letter-spacing:0">pilote ses équipes</div></div>`, org)
  const teamN = teams.map(([x, y], i) => el(`<div class="node glass" style="left:${x}px;top:${y}px;font-size:24px;font-weight:700">Équipe ${"ABC"[i]}</div>`, org))
  const lines = teams.map(([x, y]) => { const l = document.createElementNS("http://www.w3.org/2000/svg", "line"); l.setAttribute("x1", 300); l.setAttribute("y1", 205); svg.appendChild(l); return { l, x, y } })
  const R = rng(9)
  const agents = Array.from({ length: 21 }, (_, i) => {
    const ti = i % 3, k = Math.floor(i / 3)
    const n = el(`<div class="abs" style="width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:${k === 0 ? "#f5c518" : "#4da3ff"};box-shadow:0 0 14px rgba(77,163,255,.6)"></div>`, org)
    return { n, sx: 40 + R() * 520, sy: 520 + R() * 220, tx: teams[ti][0] + ((k % 3) - 1) * 40, ty: 540 + Math.floor(k / 3) * 46 }
  })
  const headA = el(`<div class="abs heading" style="left:70px;top:70px;font-size:54px">Des équipes, <span class="gold">un superviseur.</span></div>`, root)
  const capB = captions(root, [
    { t: TF, text: "Fiche individuelle", icon: "🪪" },
    { t: Tpr, text: "Productivité", icon: "📊" },
    { t: Tpe, text: "Présence", icon: "🗓️" },
    { t: Teq, text: "Équipement", icon: "📱" },
    { t: Tsim, text: "Simple et transparent", icon: "✨" },
  ])
  cue("whoosh", TF - 0.4, 0.6); cue("pop", Tt, 0.4); cue("pop", Tsup, 0.6)
  ;[Tpr, Tpe, Teq].forEach((x) => cue("pop", x, 0.45))
  return (t) => {
    const outA = P(t, TF - 0.45, 0.7, E.inOut)
    const pa = P(t, s.start - 0.4, 1.6, E.expo)
    put(A.n, { o: 1 - outA, x: lerp(500, 0, pa) + outA * 300, ry: lerp(-30, -8, pa) - outA * 30, rx: 3, s: lerp(0.85, 1, pa) * lerp(1, 0.85, outA) })
    A.setSpot(A.rect([0.18, 0.81, 0.98, 0.965]), env(t, Tsup, TF - 0.3, 0.4, 0.3))
    put(headA, { o: env(t, s.v0 - 0.2, TF - 0.2, 0.5, 0.4), y: (1 - P(t, s.v0 - 0.2, 0.6)) * 30 })
    // organigramme
    const oOrg = 1 - outA
    org.style.opacity = oOrg
    agents.forEach((a, i) => {
      const ap = P(t, s.v0 + i * 0.03, 0.4)
      const g = P(t, Tt - 0.1 + (i % 7) * 0.04, 0.9, E.inOut)
      put(a.n, { o: ap, x: lerp(a.sx, a.tx, g), y: lerp(a.sy, a.ty, g), s: lerp(0.3, 1, P(t, s.v0 + i * 0.03, 0.5, E.back)) })
    })
    teamN.forEach((n, i) => pop(n, t, Tt + 0.15 + i * 0.12, 1e9, { dy: 20 }))
    pop(supN, t, Tsup - 0.05, 1e9, { dy: -20, s0: 0.5 })
    lines.forEach(({ l, x, y }, i) => {
      const p = P(t, Tsup + 0.2 + i * 0.1, 0.6, E.inOut)
      l.setAttribute("x2", lerp(300, x, p)); l.setAttribute("y2", lerp(205, y - 30, p)); l.style.opacity = p > 0 ? 1 : 0
    })
    // fiche agent (retournement 3D)
    const pb = P(t, TF - 0.35, 1.0, E.out5)
    put(B.n, { o: P(t, TF - 0.35, 0.3), ry: lerp(70, -3, pb) + Math.sin((t - TF) * 0.4) * 1.5, rx: 5, s: lerp(0.8, 0.97, pb), x: lerp(-200, 0, pb) })
    B.setCam(camB(t))
    spotsB(t)
    capB(t)
  }
})

/* 7. La paie : circuit, mobile money, payé / reste à payer. */
scene("paie", (root, s) => {
  const TL0 = when("paie", "la paie"), TS = when("paie", "Chaque semaine"), T1 = when("paie", "le superviseur atteste"), T2 = when("paie", "la DGA valide"), T3 = when("paie", "le Directeur général approuve"),
    TP = when("paie", "payés directement"), TK = when("paie", "Payé, reste"), TR = when("paie", "reste à payer"), TZ = when("paie", "plus aucune zone")
  const OPS = [["M-Pesa", "#2f6fde"], ["Orange Money", "#1f9d68"], ["Airtel Money", "#eda100"], ["Afrimoney", "#d9468f"]].map(([n, c]) => ({ n, c, t: when("paie", n) }))
  const rig = el(`<div class="rig"></div>`, root)
  const S = screen(rig, { layers: ["paie"], w: 1400, h: 788, url: "paie", left: 260, top: 36 })
  const big = el(`<div class="abs center heading" style="top:360px;font-size:260px;background:linear-gradient(100deg,#fff 20%,#f5c518 45%,#fff 60%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent">La paie.</div>`, root)
  const cam = camTrack([
    { cx: 0.5, cy: S.topCy(1), z: 1 },
    { t: TS - 0.2, d: 1.3, cx: 0.69, cy: 0.42, z: 1.55 },
    { t: TP - 0.35, cx: 0.7, cy: 0.525, z: 1.75 },
    { t: TK - 0.4, cx: 0.58, cy: 0.21, z: 1.28 },
  ])
  const spots = spotTrack(S, [
    { t: T1 - 0.2, t2: TP - 0.2, r: [0.425, 0.388, 0.972, 0.448] },
    { t: TP, t2: TK - 0.25, r: [0.425, 0.497, 0.972, 0.553] },
    { t: TK, t2: TR - 0.1, r: [0.181, 0.155, 0.37, 0.27] },
    { t: TR, t2: s.end + 1, r: [0.384, 0.155, 0.575, 0.27] },
  ])
  const steps = el(`<div class="steps glass"><div class="line"><b></b></div></div>`, root)
  const fill = steps.querySelector(".line b")
  const SD = [["Superviseur", "atteste", T1], ["DGA", "valide", T2], ["DG", "approuve", T3], ["Mobile money", "payé", TP]].map(([a, b, tt], i) => ({
    n: el(`<div class="step"><div class="n">${i + 1}</div><div class="l1">${a}</div><div class="l2">${b}</div></div>`, steps), tt,
  }))
  const ops = OPS.map((o, i) => ({ ...o, el: el(`<div class="op" style="left:${150 + i * 330}px;top:860px;background:linear-gradient(140deg, ${o.c}, ${o.c}cc)"><div class="k">Mobile money</div><div class="v">${o.n}</div></div>`, root) }))
  const phone = el(`<div class="phone" style="left:1510px;top:150px"><div class="scr"><div class="notch"></div><div class="time">09:41</div><div class="date">vendredi 27 novembre</div>
    <div class="notif"><div class="h"><i></i>Mobile money · maintenant</div><div class="b">Paiement reçu : 70,00 $US</div><div class="c">ONIP · Lot ADR-KIN-01 · semaine 47</div></div></div></div>`, root)
  const k1 = el(`<div class="kpi glass" style="left:300px;top:820px;border-color:rgba(31,157,104,.6)"><div class="k">Payé aux agents</div><div class="v" style="color:#5fe0a6">0 $US</div></div>`, root)
  const k2 = el(`<div class="kpi glass" style="left:1000px;top:820px;border-color:rgba(237,161,0,.6)"><div class="k">Reste à payer</div><div class="v" style="color:#ffc94d">0 $US</div></div>`, root)
  cue("impact", TL0 - 0.05, 0.8)
  ;[T1, T2, T3, TP].forEach((x) => cue("pop", x, 0.6))
  OPS.forEach((o) => cue("pop", o.t, 0.45))
  const tPhone = TP + 0.6
  cue("notif", tPhone + 0.9, 0.8); cue("shimmer", TZ, 0.7)
  return (t) => {
    // « La paie. »
    const bi = P(t, TL0 - 0.15, 0.7, E.back), bo = P(t, TS - 0.45, 0.5, E.inOut)
    put(big, { o: P(t, TL0 - 0.15, 0.25) * (1 - bo), s: lerp(1.5, 1, bi) * lerp(1, 1.3, bo), b: (1 - P(t, TL0 - 0.15, 0.3)) * 16 + bo * 20 })
    big.style.backgroundPosition = `${lerp(100, 0, P(t, TL0, 1.6, E.inOut))}% 0`
    // écran : loin et flou, puis au premier plan
    const pf = P(t, TS - 0.5, 1.2, E.out5)
    put(S.n, { o: lerp(0.45, 1, pf), z: lerp(-900, 0, pf), rx: lerp(18, 4, pf), ry: Math.sin((t - s.start) * 0.35) * 2, b: lerp(7, 0, pf), y: lerp(60, 0, pf) })
    S.setCam(cam(t))
    spots(t)
    // circuit
    const so = env(t, TS + 0.2, TP + 0.5, 0.5, 0.4)
    put(steps, { o: so, y: (1 - P(t, TS + 0.2, 0.6)) * 80 + P(t, TP + 0.1, 0.4) * 60 })
    const done = SD.filter((d) => t >= d.tt).length
    fill.style.width = clamp((done - 1 + (done < 4 && done > 0 ? P(t, SD[done - 1].tt, 0.8) * 0 : 0)) / 3, 0, 1) * 100 + "%"
    SD.forEach((d, i) => {
      const on = P(t, d.tt, 0.35)
      const c = d.n.querySelector(".n")
      c.style.background = on > 0.5 ? (i === 3 ? "#1f9d68" : "#0b6fe8") : "#12204a"
      c.style.borderColor = on > 0.5 ? "#9fd0ff" : "rgba(255,255,255,.25)"
      c.style.color = on > 0.5 ? "#fff" : "rgba(255,255,255,.6)"
      c.style.boxShadow = on > 0.5 ? `0 0 ${30 + 20 * (1 - P(t, d.tt, 0.8))}px rgba(77,163,255,.8)` : "none"
      c.style.transform = `scale(${1 + 0.25 * (1 - P(t, d.tt, 0.5, E.out)) * (t > d.tt ? 1 : 0)})`
      c.textContent = on > 0.5 ? "✓" : String(i + 1)
    })
    // opérateurs
    ops.forEach((o) => pop(o.el, t, o.t - 0.05, TK + 0.2, { dy: 120, s0: 0.7 }))
    pop(phone, t, tPhone, TK + 0.5, { dy: 0, s0: 0.9, x: (1 - P(t, tPhone, 0.7, E.out5)) * 520 })
    put(phone.querySelector(".notif"), { o: P(t, tPhone + 0.9, 0.3), y: (1 - P(t, tPhone + 0.9, 0.5, E.back)) * -40, s: lerp(0.9, 1, P(t, tPhone + 0.9, 0.5)) })
    // payé / reste à payer
    pop(k1, t, TK + 0.3, 1e9, { dy: 60 })
    pop(k2, t, TR - 0.05, 1e9, { dy: 60 })
    k1.querySelector(".v").textContent = fmt(26244 * P(t, TK, 1.3, E.out5)) + " $US"
    k2.querySelector(".v").textContent = fmt(10599 * P(t, TR, 1.3, E.out5)) + " $US"
    S.shine(P(t, TZ - 0.1, 1.2, E.inOut))
  }
})

/* 8. Gouvernance : traçabilité, périmètres, exports. */
scene("gouvernance", (root, s) => {
  const Tt = when("gouvernance", "tracée"), Th = when("gouvernance", "horodatée"), Ta = when("gouvernance", "attribuée"), TC = when("gouvernance", "Chacun ne voit"),
    Trien = when("gouvernance", "et rien de plus"), TE = when("gouvernance", "Et toutes les données"), Tclic = when("gouvernance", "en un clic"),
    Tx = when("gouvernance", "en Excel"), Tpdf = when("gouvernance", "en PDF"), Tcsv = when("gouvernance", "en CSV")
  const rig = el(`<div class="rig"></div>`, root)
  const J = screen(rig, { layers: ["journal"], w: 1500, h: 845, url: "journal", left: 210, top: 92 })
  const X = screen(rig, { layers: ["exports"], w: 1400, h: 788, url: "exports", left: 260, top: 110 })
  J.setCam({ cx: 0.56, cy: 0.62, z: 1.3 })
  const rows = [0.413, 0.506, 0.551, 0.644, 0.69, 0.783]
  const capJ = captions(root, [
    { t: Tt, text: "Tracée", icon: "🧾" },
    { t: Th, text: "Horodatée", icon: "⏱️" },
    { t: Ta, t2: TC - 0.2, text: "Attribuée", icon: "👤" },
  ])
  const head = el(`<div class="abs center heading" style="top:120px;font-size:72px">Chacun son <span class="gold">périmètre.</span></div>`, root)
  const ROLES = [["DG", "Approbation finale", "paie-dg"], ["DGA", "Pilotage national", "dash-dga"], ["Superviseur", "Ses équipes, ses zones", "dash-sup"], ["Agent", "Son espace personnel", "dash-agent"]]
  const roles = ROLES.map(([r, p, img], i) => ({
    n: el(`<div class="role" style="left:${110 + i * 440}px;top:330px"><div class="shot"><img src="shots/${img}.png"/><div class="lock">🔒</div></div><div class="meta"><div class="r">${r}</div><div class="p">${p}</div></div></div>`, root),
    t: TC + 0.15 + i * 0.17,
  }))
  const files = [["Excel", "XLSX", "#1f9d68", Tx, -560], ["PDF", "PDF", "#ce1021", Tpdf, 0], ["CSV", "CSV", "#2f6fde", Tcsv, 560]].map(([nm, b, c, tt, dx]) => ({
    n: el(`<div class="file" style="left:875px;top:440px"><div class="badge" style="background:${c}">${b}</div><div class="nm">synthese-pilotage.${b.toLowerCase()}</div></div>`, root), tt, dx,
  }))
  const cursor = el(`<svg class="cursor" viewBox="0 0 24 24" style="left:0;top:0"><path d="M4 2l16 9-7 2-3 7z" fill="#fff" stroke="#0a2a6b" stroke-width="1.5" stroke-linejoin="round"/></svg>`, root)
  const ripple = el(`<div class="ripple"></div>`, root)
  cue("whoosh", TC - 0.35, 0.6); cue("whoosh", TE - 0.35, 0.5); cue("click", Tclic + 0.05, 0.8)
  ;[Tt, Th, Ta].forEach((x) => cue("tick", x, 0.5))
  roles.forEach((r) => cue("pop", r.t, 0.4)); cue("lock", Trien + 0.1, 0.7)
  files.forEach((f) => cue("pop", f.tt, 0.55))
  return (t) => {
    // journal
    const pj = P(t, s.start - 0.4, 1.6, E.expo), oj = P(t, TC - 0.45, 0.6, E.inOut)
    put(J.n, { o: 1 - oj, y: lerp(300, 0, pj), rx: lerp(30, 5, pj), s: lerp(0.8, 0.97, pj) * lerp(1, 0.7, oj), z: -oj * 400 })
    const ri = t < Th ? 0 : t < Ta ? 2 : 4
    const scan = rows[ri]
    J.setSpot(J.rect([0.183, scan - 0.024, 0.975, scan + 0.024]), env(t, Tt - 0.1, TC - 0.3, 0.3, 0.3))
    capJ(t)
    // périmètres
    const ro = 1 - P(t, TE - 0.45, 0.5, E.inOut)
    put(head, { o: P(t, TC - 0.05, 0.4) * ro, y: (1 - P(t, TC, 0.6)) * 30 })
    roles.forEach((r, i) => {
      const p = P(t, r.t, 0.8, E.out5)
      put(r.n, { o: P(t, r.t, 0.3) * ro, y: lerp(260, 0, p) - (1 - ro) * 80, ry: lerp(35, (i - 1.5) * -5, p), rx: lerp(25, 4, p), s: lerp(0.8, 1, p) })
      const lk = r.n.querySelector(".lock")
      put(lk, { o: P(t, Trien + i * 0.08, 0.2), s: lerp(1.8, 1, P(t, Trien + i * 0.08, 0.5, E.back)) })
    })
    // exports
    const px = P(t, TE - 0.35, 1.2, E.out5)
    put(X.n, { o: P(t, TE - 0.35, 0.3), y: lerp(320, 0, px), rx: lerp(30, 4, px), s: lerp(0.8, 0.97, px) })
    X.setCam(camTrack([{ cx: 0.5, cy: 0.5, z: 1 }, { t: TE + 0.6, d: 1.4, cx: 0.4, cy: 0.38, z: 1.5 }])(t))
    // curseur vers le bouton Excel
    const target = X.point([0.27, 0.368])
    const rect = X.vp.getBoundingClientRect()
    const tx = rect.left + target.x * (rect.width / X.w), ty = rect.top + target.y * (rect.height / X.h)
    const pc = P(t, TE + 0.7, Math.max(0.6, Tclic - TE - 0.6), E.inOut)
    put(cursor, { o: env(t, TE + 0.5, s.end + 1, 0.3), x: lerp(1500, tx - 6, pc), y: lerp(980, ty - 4, pc), s: t > Tclic && t < Tclic + 0.15 ? 0.85 : 1 })
    const rp = P(t, Tclic, 0.6)
    put(ripple, { o: rp > 0 ? (1 - rp) : 0, x: tx - 10, y: ty - 10, s: lerp(1, 6, rp) })
    files.forEach((f, i) => {
      const p = P(t, f.tt, 0.9, E.out5)
      const arc = Math.sin(p * Math.PI) * -160
      put(f.n, { o: P(t, f.tt, 0.2), x: lerp(tx - 960, f.dx, p), y: lerp(ty - 540, -330 + arc * 0.3, p) + arc, s: lerp(0.3, 1, P(t, f.tt, 0.7, E.back)), r: lerp(-20, (i - 1) * 6, p) })
    })
  }
})

/* 9. Signature. */
scene("outro", (root, s) => {
  const T0 = when("outro", "ONIP Pilotage"), L1 = when("outro", "Des données fiables"), L2 = when("outro", "Des décisions"), L3 = when("outro", "Des agents payés"),
    TP = when("outro", "Parce qu"), TR = when("outro", "République"), TC = when("outro", "chaque adresse compte")
  const lock = el(`<div class="abs" style="left:0;right:0;top:150px;display:flex;justify-content:center;align-items:center;gap:30px">
    <div style="flex:none;width:170px;height:170px;filter:drop-shadow(0 16px 40px rgba(11,111,232,.7))">${LOGO.replace('width="100%" height="100%"', 'width="170" height="170"').replace(/pinG/g, 'pinG2')}</div>
    <div><div class="heading" style="font-size:130px">ONIP<span class="gold">.</span></div><div class="eyebrow" style="font-size:24px;letter-spacing:.42em;margin-top:6px">Pilotage · Adressage</div></div></div>`, root)
  const lines = [["Des données fiables.", L1], ["Des décisions éclairées.", L2], ["Des agents payés à temps.", L3]].map(([tx, tt], i) => ({
    n: el(`<div class="abs center heading" style="top:${470 + i * 120}px;font-size:76px"><span class="gold" style="margin-right:22px">✓</span>${tx}</div>`, root), tt,
  }))
  const rdc = el(`<div class="abs center eyebrow" style="top:500px;font-size:28px;color:#9ccaff">République démocratique du Congo</div>`, root)
  const fin = el(`<div class="abs center heading" style="top:560px;font-size:150px">Chaque adresse <span class="gold">compte.</span></div>`, root)
  const stripe = el(`<div class="abs stripe" style="left:560px;top:770px;width:800px"></div>`, root)
  const url = el(`<div class="abs center" style="top:820px;font-size:28px;color:rgba(255,255,255,.65)">ONIP · Pilotage des campagnes d’adressage</div>`, root)
  cue("impact", TC - 0.05, 1); cue("riser", TC - 2.2, 0.5)
  lines.forEach((l) => cue("pop", l.tt, 0.5))
  return (t) => {
    const lo = P(t, TP - 0.3, 0.7, E.inOut)
    put(lock, { o: P(t, T0 - 0.2, 0.5), s: lerp(0.8, 1, P(t, T0 - 0.2, 0.9, E.back)) * lerp(1, 0.78, lo), y: -lo * 60, b: (1 - P(t, T0 - 0.2, 0.4)) * 14 })
    lines.forEach((l) => put(l.n, { o: P(t, l.tt - 0.1, 0.35) * (1 - lo), x: (1 - P(t, l.tt - 0.1, 0.6, E.out5)) * -120, b: (1 - P(t, l.tt - 0.1, 0.35)) * 10 + lo * 10, y: -lo * 40 }))
    put(rdc, { o: P(t, TR - 0.1, 0.5), y: (1 - P(t, TR - 0.1, 0.6)) * 20 })
    put(fin, { o: P(t, TC - 0.1, 0.25), s: lerp(1.35, 1, P(t, TC - 0.1, 0.8, E.out5)), b: (1 - P(t, TC - 0.1, 0.3)) * 18, y: P(t, s.end - 4, 3, E.inOut) * -10 })
    put(stripe, { o: P(t, TC + 0.3, 0.3) })
    stripe.style.transform = `scaleX(${P(t, TC + 0.3, 1.2, E.inOut)})`
    put(url, { o: P(t, TC + 1.2, 0.8), y: (1 - P(t, TC + 1.2, 0.8)) * 16 })
  }
}, { noOut: true })

/* ---------- fond, transitions, grain ---------- */
const bg = document.getElementById("bg").getContext("2d")
const BR = rng(7)
const parts = Array.from({ length: 170 }, () => ({ x: BR() * 1920, y: BR() * 1080, vx: (BR() - 0.5) * 16, vy: -(5 + BR() * 18), r: 0.6 + BR() * 1.9, ph: BR() * 6.28 }))
function blob(x, y, r, c) { const gr = bg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, "rgba(0,0,0,0)"); bg.fillStyle = gr; bg.fillRect(x - r, y - r, 2 * r, 2 * r) }
function drawBg(t) {
  const g = bg
  g.globalCompositeOperation = "source-over"
  const grd = g.createLinearGradient(0, 0, 0, 1080); grd.addColorStop(0, "#08183b"); grd.addColorStop(1, "#030a1e"); g.fillStyle = grd; g.fillRect(0, 0, 1920, 1080)
  g.globalCompositeOperation = "lighter"
  blob(960 + Math.sin(t * 0.13) * 560, 380 + Math.cos(t * 0.11) * 220, 760, "rgba(11,111,232,0.30)")
  blob(1520 + Math.cos(t * 0.09) * 300, 900 + Math.sin(t * 0.12) * 120, 560, "rgba(245,197,24,0.09)")
  blob(300 + Math.sin(t * 0.07) * 220, 820 + Math.cos(t * 0.1) * 160, 600, "rgba(77,163,255,0.15)")
  g.globalCompositeOperation = "source-over"
  // courbes de niveau (évocation cartographique)
  g.lineWidth = 1.2
  for (let k = 0; k < 9; k++) {
    g.strokeStyle = `rgba(120,175,255,${0.05 + (k % 3) * 0.012})`
    g.beginPath()
    for (let x = -20; x <= 1940; x += 24) {
      const y = 120 + k * 110 + Math.sin(x * 0.004 + k * 0.9 + t * 0.12) * 46 + Math.sin(x * 0.011 - t * 0.08 + k) * 18
      x < 0 ? g.moveTo(x, y) : g.lineTo(x, y)
    }
    g.stroke()
  }
  g.globalCompositeOperation = "lighter"
  for (const p of parts) {
    const x = (((p.x + p.vx * t) % 1920) + 1920) % 1920, y = (((p.y + p.vy * t) % 1080) + 1080) % 1080
    const a = 0.22 + 0.22 * Math.sin(t * 1.4 + p.ph)
    g.fillStyle = `rgba(175,212,255,${a})`
    g.beginPath(); g.arc(x, y, p.r, 0, 6.283); g.fill()
  }
  g.globalCompositeOperation = "source-over"
}
const gc = document.getElementById("grain").getContext("2d")
const GR = rng(3)
const grains = Array.from({ length: 6 }, () => { const im = gc.createImageData(480, 270); for (let i = 0; i < im.data.length; i += 4) { const v = GR() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255 } return im })
const streak = document.getElementById("streak"), flash = document.getElementById("flash"), fade = document.getElementById("fade")
const bounds = scenes.slice(1).map((sc) => sc.start)
bounds.forEach((b) => cue("whoosh", b - 0.5, 0.75))

window.seek = (t) => {
  drawBg(t)
  for (const sc of scenes) {
    const a = sc.start, b = sc.end
    if (t < a - 0.6 || t > b + 0.6) { if (sc.on) { sc.root.style.display = "none"; sc.on = false } continue }
    if (!sc.on) { sc.root.style.display = "block"; sc.on = true }
    const ein = sc.noIn ? 1 : P(t, a - 0.5, 1.0, E.inOut), eout = sc.noOut ? 0 : P(t, b - 0.5, 1.0, E.inOut)
    sc.root.style.opacity = ein * (1 - eout)
    sc.root.style.transform = `scale(${lerp(1.1, 1, ein) * lerp(1, 0.9, eout)})`
    const bl = (1 - ein) * 18 + eout * 18
    sc.root.style.filter = bl > 0.3 ? `blur(${bl}px)` : "none"
    sc.render(t)
  }
  // transitions : traînée lumineuse + éclair
  let so = 0, sx = -700, fo = 0
  for (const b of bounds) {
    const p = (t - (b - 0.5)) / 0.9
    if (p > 0 && p < 1) { so = Math.sin(p * Math.PI); sx = lerp(-700, 2300, E.inOut(p)) }
    fo = Math.max(fo, Math.exp(-Math.pow((t - b) / 0.12, 2)) * 0.35)
  }
  streak.style.opacity = so; streak.style.left = sx + "px"
  flash.style.opacity = fo
  gc.putImageData(grains[Math.floor(t * TL.fps) % grains.length], 0, 0)
  fade.style.opacity = Math.max(1 - P(t, 0, 0.9), P(t, TL.total - 1.4, 1.3, E.inOut))
}

/* Prêt quand polices et images sont décodées. */
window.READY = (async () => {
  await document.fonts.ready
  await Promise.all([...document.images].map((im) => (im.complete ? im.decode().catch(() => {}) : new Promise((r) => { im.onload = () => im.decode().then(r, r); im.onerror = r }))))
  window.seek(0)
  return true
})()
