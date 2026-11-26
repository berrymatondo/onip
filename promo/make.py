"""Fabrication du film promotionnel ONIP Pilotage.

    python promo/make.py all <travail> [--workers 4] [--total 150]
    étapes séparées : timeline | stills <t1,t2,...> | render | audio | mux

<travail> doit contenir shots/ (captures, cf. capture.py) et voice/ (cf. voice.py).
Le film final est écrit dans promo/out/ONIP-Pilotage-promo.mp4.
"""
import json, math, re, shutil, subprocess, sys, time, wave
from multiprocessing import Process
from pathlib import Path

import numpy as np
import imageio_ffmpeg

HERE = Path(__file__).parent
FF = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 30
SR = 48000


def arg(name, default):
    return type(default)(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


WORK = Path(sys.argv[2]).resolve()
STAGE = WORK / "stage"
TOTAL = arg("--total", 150.0)
WORKERS = arg("--workers", 4)
OUTDIR = HERE / "out"


# ----------------------------------------------------------------------------- chronologie
def speech_segments(wav, n_sent, expected=None):
    """Débuts / fins de phrases détectés dans la voix : pour chaque fin de phrase attendue
    (position proportionnelle au texte), le silence le plus proche."""
    r = subprocess.run([FF, "-i", str(wav), "-af", "silencedetect=noise=-38dB:d=0.16", "-f", "null", "-"], capture_output=True, text=True)
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    with wave.open(str(wav)) as w:
        dur = w.getnframes() / w.getframerate()
    sil = [(a, b) for a, b in zip(st, en) if 0.05 < a < dur - 0.05]
    if len(sil) < n_sent - 1:
        return None, dur
    if expected:
        cut, free = [], list(sil)
        for e in expected:
            best = min(free, key=lambda s: abs((s[0] + s[1]) / 2 - e * dur) - 0.6 * (s[1] - s[0]))
            cut.append(best); free.remove(best)
        cut.sort()
    else:
        cut = sorted(sorted(sil, key=lambda s: s[1] - s[0], reverse=True)[: n_sent - 1])
    bounds, t = [], 0.0
    for a, b in cut:
        bounds.append((t, a)); t = b
    bounds.append((t, dur))
    return bounds, dur


def timeline():
    cfg = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
    voice = WORK / "voice"
    durs = json.loads((voice / "durations.json").read_text(encoding="utf-8"))["scenes"]
    ids = [s["id"] for s in cfg["scenes"]]
    lead, tail = 2.4, 6.8
    vsum = sum(durs[i] for i in ids)
    gap = min(3.4, max(1.2, (TOTAL - lead - tail - vsum) / (len(ids) - 1)))
    scenes, t = {}, lead
    for k, sc in enumerate(cfg["scenes"]):
        text = sc["text"]
        parts = [m for m in re.finditer(r"[^.!?]+[.!?]*", text) if m.group().strip()]
        expected = [m.end() / len(text) for m in parts[:-1]]
        segs, dur = speech_segments(voice / f"{sc['id']}.wav", len(parts), expected)
        sent = []
        for j, m in enumerate(parts):
            c0, c1 = m.start() + (len(m.group()) - len(m.group().lstrip())), m.end()
            if segs:
                t0, t1 = segs[j]
            else:  # répartition proportionnelle au nombre de caractères
                t0, t1 = dur * m.start() / len(text), dur * m.end() / len(text)
            sent.append({"c0": c0, "c1": c1, "t0": round(t0, 3), "t1": round(t1, 3)})
        scenes[sc["id"]] = {"v0": round(t, 3), "vdur": dur, "text": text, "sent": sent}
        t += dur + gap
    total = round(t - gap + tail, 3)
    for k, i in enumerate(ids):
        s = scenes[i]
        s["start"] = 0.0 if k == 0 else round(scenes[ids[k - 1]]["v0"] + scenes[ids[k - 1]]["vdur"] + gap * 0.42, 3)
        s["end"] = total if k == len(ids) - 1 else None
    for k, i in enumerate(ids[:-1]):
        scenes[i]["end"] = scenes[ids[k + 1]]["start"]
    from PIL import Image
    img = {p.stem: list(Image.open(p).size) for p in (WORK / "shots").glob("*.png")}
    tl = {"fps": FPS, "total": total, "order": ids, "gap": gap, "scenes": scenes, "img": img}
    # scène de rendu
    STAGE.mkdir(parents=True, exist_ok=True)
    for f in ["composition.html", "composition.js"]:
        shutil.copy(HERE / f, STAGE / f)
    if (STAGE / "assets").exists():
        shutil.rmtree(STAGE / "assets")
    shutil.copytree(HERE / "assets", STAGE / "assets")
    if not (STAGE / "shots").exists():
        shutil.copytree(WORK / "shots", STAGE / "shots")
    (STAGE / "timeline.js").write_text("window.TL = " + json.dumps(tl, ensure_ascii=False) + ";", encoding="utf-8")
    (WORK / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"chronologie : {total:.1f} s · écart entre scènes {gap:.2f} s")
    for i in ids:
        s = scenes[i]
        print(f"  {i:<12} {s['start']:6.1f} → {s['end']:6.1f}   voix {s['v0']:6.1f} (+{s['vdur']:.1f})   phrases {len(s['sent'])}")
    return tl


# ----------------------------------------------------------------------------- rendu
def open_page(p):
    b = p.chromium.launch(channel="chrome", headless=True, args=["--force-color-profile=srgb", "--disable-lcd-text"])
    page = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page.goto((STAGE / "composition.html").as_uri())
    page.wait_for_function("window.READY !== undefined")
    page.evaluate("window.READY")
    return b, page


def render_range(f0, f1, out):
    from playwright.sync_api import sync_playwright
    enc = subprocess.Popen([FF, "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-r", str(FPS), str(out)], stdin=subprocess.PIPE)
    with sync_playwright() as p:
        b, page = open_page(p)
        t0 = time.time()
        for f in range(f0, f1):
            page.evaluate(f"window.seek({f / FPS})")
            enc.stdin.write(page.screenshot(type="jpeg", quality=93))
            if (f - f0) % 300 == 0:
                print(f"  [{out.stem}] {f - f0}/{f1 - f0} images · {time.time() - t0:.0f} s", flush=True)
        b.close()
    enc.stdin.close(); enc.wait()


def stills(times):
    from playwright.sync_api import sync_playwright
    d = WORK / "stills"; d.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b, page = open_page(p)
        for t in times:
            page.evaluate(f"window.seek({t})")
            page.screenshot(path=str(d / f"t{t:06.2f}.jpg"), type="jpeg", quality=85)
        b.close()
    print("images fixes dans", d)


def render(tl):
    n = int(round(tl["total"] * FPS))
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:  # repères sonores définis par la composition
        b, page = open_page(p)
        (WORK / "cues.json").write_text(json.dumps(page.evaluate("window.CUES")), encoding="utf-8")
        b.close()
    chunks = [(i * n // WORKERS, (i + 1) * n // WORKERS, WORK / f"part{i}.mp4") for i in range(WORKERS)]
    t0 = time.time()
    procs = [Process(target=render_range, args=c) for c in chunks]
    [p.start() for p in procs]; [p.join() for p in procs]
    lst = WORK / "parts.txt"
    lst.write_text("".join(f"file '{c[2].as_posix()}'\n" for c in chunks), encoding="utf-8")
    subprocess.run([FF, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(WORK / "video.mp4")], check=True)
    print(f"vidéo rendue : {n} images en {time.time() - t0:.0f} s")


# ----------------------------------------------------------------------------- audio
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def fft_convolve(x, ir):
    n = len(x) + len(ir) - 1
    nf = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(ir, nf), nf)[: len(x)]


def smooth(x, win):
    c = np.cumsum(np.insert(x, 0, 0.0))
    y = (c[win:] - c[:-win]) / win
    return np.concatenate([np.full(win - 1, y[0]), y])


def audio(tl):
    rng = np.random.default_rng(11)
    total = tl["total"]
    N = int(total * SR) + SR
    T = np.arange(N) / SR
    sc = tl["scenes"]
    L = np.zeros(N); R = np.zeros(N)          # musique sèche
    RV = np.zeros(N)                           # envoi réverbération (mono)
    FX = np.zeros((2, N))                      # effets sonores

    def add(buf, start, sig, gain=1.0):
        i = int(start * SR)
        if i >= N: return
        if i < 0: sig = sig[-i:]; i = 0
        j = min(N, i + len(sig))
        buf[i:j] += sig[: j - i] * gain

    impact_t = sc["titre"]["v0"] - 0.15
    beat = 60 / 96
    chord_len = 8 * beat
    origin = impact_t - math.ceil(impact_t / chord_len) * chord_len
    drums_on, drums_off = sc["dashboard"]["start"] - 0.3, sc["outro"]["start"]
    snare_on = sc["paie"]["start"]
    CH = [([57, 60, 64, 71], 45), ([53, 57, 60, 64], 41), ([60, 64, 67, 71], 48), ([55, 59, 62, 69], 43)]  # Am(add9) Fmaj7 Cmaj7 G(add9)

    # nappe (harmoniques, voix désaccordées) avec ouverture progressive du « filtre »
    k = 0
    while origin + k * chord_len < total + chord_len:
        c0 = origin + k * chord_len
        notes, root = CH[k % 4]
        a, b = max(0.0, c0 - 0.6), min(total + 2, c0 + chord_len + 1.8)
        if b > a:
            idx = slice(int(a * SR), int(b * SR)); tt = T[idx] - a
            dur = b - a
            envp = np.clip(tt / 1.4, 0, 1) * np.clip((dur - tt) / 1.8, 0, 1)
            bright = 2.2 if c0 < impact_t else (4.5 if c0 < drums_off else 3.2)
            for m in notes:
                for det, pan in ((-7, 0.2), (0, 0.5), (7, 0.8)):
                    f = mtof(m) * 2 ** (det / 1200); ph = rng.random() * 6.28
                    sig = sum(np.sin(2 * np.pi * f * h * tt + ph * h) / h * math.exp(-h / bright) for h in range(1, 9))
                    sig *= envp * 0.022
                    L[idx] += sig * (1 - pan); R[idx] += sig * pan
                    RV[idx] += sig * 0.5
            # basse (sub) sous la nappe
            sub = np.sin(2 * np.pi * mtof(root - 12) * tt) * envp * (0.10 if c0 < impact_t else 0.16)
            L[idx] += sub; R[idx] += sub
        k += 1

    # batterie et arpège
    kick_env = np.zeros(N)
    n_beats = int((total - origin) / beat) + 2
    for n in range(n_beats):
        tb = origin + n * beat
        if tb < 0 or tb > total: continue
        chord = CH[int((tb - origin) // chord_len) % 4][0]
        if drums_on <= tb < drums_off:
            d = 0.42; tt = np.arange(int(d * SR)) / SR
            f = 46 + 90 * np.exp(-tt / 0.035)
            kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.16) * 0.55
            kick[:80] += rng.standard_normal(80) * 0.15
            add(L, tb, kick); add(R, tb, kick)
            add(kick_env, tb, np.exp(-tt / 0.18))
            hat_t = tb + beat / 2
            hd = int(0.05 * SR); hn = rng.standard_normal(hd); hn = hn - smooth(hn, 6)
            hat = hn * np.exp(-np.arange(hd) / SR / 0.012) * 0.05
            add(L, hat_t, hat * 0.8); add(R, hat_t, hat * 1.2)
            if tb >= snare_on and n % 2 == 1:
                sd = int(0.22 * SR); st = np.arange(sd) / SR
                sn = (rng.standard_normal(sd) * 0.6 + np.sin(2 * np.pi * 185 * st)) * np.exp(-st / 0.07) * 0.12
                add(L, tb, sn); add(R, tb, sn); add(RV, tb, sn * 0.6)
        if impact_t + 1.0 <= tb < total - 3:
            for half in (0, 1):
                ta = tb + half * beat / 2
                seq = [0, 1, 2, 3, 2, 1, 3, 0]
                m = chord[seq[(n * 2 + half) % 8]] + 12
                d = 0.5; tt = np.arange(int(d * SR)) / SR
                f = mtof(m)
                pl = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt) + 0.12 * np.sin(6 * np.pi * f * tt)) * np.exp(-tt / 0.16) * np.clip(tt / 0.004, 0, 1)
                g = 0.035 if tb < drums_on or tb >= drums_off else 0.05
                add(L, ta, pl * g); add(R, ta, pl * g * 0.7)
                add(R, ta + beat * 0.75, pl * g * 0.45); add(L, ta + beat * 1.5, pl * g * 0.25)  # écho ping-pong
                add(RV, ta, pl * g * 0.6)
    # pompage de la basse et de la nappe sous la grosse caisse
    pump = 1 - 0.45 * np.clip(kick_env, 0, 1)
    L *= pump; R *= pump

    # ---- effets sonores
    def partials(d, f_of_t, n=48, spread=0.35, env=None):
        tt = np.arange(int(d * SR)) / SR
        base = f_of_t(tt)
        out = np.zeros_like(tt)
        for _ in range(n):
            ratio = 1 + (rng.random() - 0.5) * 2 * spread
            out += np.sin(2 * np.pi * np.cumsum(base * ratio) / SR + rng.random() * 6.28) * rng.random()
        out /= n ** 0.5
        return out * (env(tt) if env else 1)

    def whoosh(d=0.9):
        sig = partials(d, lambda tt: 250 + 2600 * np.sin(np.pi * tt / d) ** 2, env=lambda tt: np.sin(np.pi * tt / d) ** 2)
        noise = rng.standard_normal(len(sig)); noise = smooth(noise, 3) - smooth(noise, 40)
        return (sig * 0.5 + noise * 0.35 * np.sin(np.pi * np.arange(len(sig)) / len(sig)) ** 2) * 0.35

    def riser(d=2.0):
        sig = partials(d, lambda tt: 180 + 1800 * (tt / d) ** 2, env=lambda tt: (tt / d) ** 2.2)
        noise = rng.standard_normal(len(sig)) * (np.arange(len(sig)) / len(sig)) ** 2.5
        return (sig * 0.4 + (noise - smooth(noise, 20)) * 0.25) * 0.5

    def impact(d=2.6, f0=75):
        tt = np.arange(int(d * SR)) / SR
        boom = np.sin(2 * np.pi * np.cumsum(f0 * np.exp(-tt / 0.6) + 28) / SR) * np.exp(-tt / 0.7)
        nb = rng.standard_normal(len(tt)); nb = smooth(nb, 18) * np.exp(-tt / 0.12) * 2.2
        return (boom * 0.9 + nb * 0.4) * 0.55

    def blip(f0=900, f1=1400, d=0.09):
        tt = np.arange(int(d * SR)) / SR
        return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * tt / d) / SR) * np.exp(-tt / 0.03) * 0.22

    def chime():
        d = 0.9; tt = np.arange(int(d * SR)) / SR
        a = np.sin(2 * np.pi * mtof(88) * tt) * np.exp(-tt / 0.25)
        b = np.zeros_like(tt); s = int(0.09 * SR); b[s:] = np.sin(2 * np.pi * mtof(95) * tt[: len(tt) - s]) * np.exp(-tt[: len(tt) - s] / 0.35)
        return (a + b) * 0.16

    def ping():
        d = 1.4; tt = np.arange(int(d * SR)) / SR
        return np.sin(2 * np.pi * 1180 * tt) * np.exp(-tt / 0.35) * 0.16 + np.sin(2 * np.pi * 2360 * tt) * np.exp(-tt / 0.15) * 0.04

    def click():
        d = 0.04; tt = np.arange(int(d * SR)) / SR
        return (rng.standard_normal(len(tt)) * np.exp(-tt / 0.003) * 0.5 + np.sin(2 * np.pi * 3200 * tt) * np.exp(-tt / 0.006)) * 0.25

    def shimmer(d=1.6):
        tt = np.arange(int(d * SR)) / SR
        out = np.zeros_like(tt)
        for _ in range(40):
            st = rng.random() * d * 0.6; f = 3000 + rng.random() * 5000
            e = np.where(tt > st, np.exp(-(tt - st) / 0.12), 0)
            out += np.sin(2 * np.pi * f * tt) * e * rng.random()
        return out * 0.03

    cues = json.loads((WORK / "cues.json").read_text(encoding="utf-8"))
    for c in cues:
        typ, t, g = c["type"], c["t"], c["gain"]
        pan = 0.5 + (rng.random() - 0.5) * 0.5
        if typ == "whoosh": s = whoosh()
        elif typ == "riser": s = riser(); add(RV, t, s * g * 0.5)
        elif typ in ("impact", "hit"): s = impact(f0=75 if typ == "impact" else 95); add(RV, t, s * g * 0.6)
        elif typ == "pop": s = blip()
        elif typ == "tick": s = blip(2000, 2400, 0.03)
        elif typ == "notif": s = chime(); add(RV, t, s * g * 0.5)
        elif typ == "ping": s = ping(); add(RV, t, s * g * 0.8)
        elif typ in ("click", "lock"): s = click()
        elif typ == "shimmer": s = shimmer(); add(RV, t, s * g)
        else: continue
        add(FX[0], t, s * g * (1 - pan) * 2); add(FX[1], t, s * g * pan * 2)

    # réverbération (réponse impulsionnelle synthétique)
    irn = int(2.8 * SR); it = np.arange(irn) / SR
    irL = rng.standard_normal(irn) * np.exp(-it / 0.75); irR = rng.standard_normal(irn) * np.exp(-it / 0.75)
    irL = smooth(irL, 4); irR = smooth(irR, 4)
    irL /= np.abs(irL).sum() ** 0.5 * 9; irR /= np.abs(irR).sum() ** 0.5 * 9
    wetL, wetR = fft_convolve(RV, irL), fft_convolve(RV, irR)

    music = np.stack([L + wetL * 0.9, R + wetR * 0.9]) + FX
    # voix
    VO = np.zeros(N)
    for i in tl["order"]:
        with wave.open(str(WORK / "voice" / f"{i}.wav")) as w:
            data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, w.getnchannels()).mean(axis=1) / 32768
        add(VO, sc[i]["v0"], data)
    VO = VO / (np.abs(VO).max() + 1e-9) * 0.82
    # ducking : la musique s’efface sous la voix
    env_v = smooth(np.abs(VO), int(0.25 * SR))
    duck = 1 - 0.62 * np.clip(env_v / 0.04, 0, 1)
    duck = smooth(duck, int(0.12 * SR))
    music_mix = music.copy()
    music_mix[0] = (L + wetL * 0.9) * duck + FX[0] * (0.55 + 0.45 * duck)
    music_mix[1] = (R + wetR * 0.9) * duck + FX[1] * (0.55 + 0.45 * duck)
    m_peak = np.abs(music_mix).max() + 1e-9
    music_mix = music_mix / m_peak * 0.5
    mix = music_mix + np.stack([VO, VO])
    # fondus d’entrée / sortie et limiteur doux
    fade = np.clip(T / 0.8, 0, 1) * np.clip((total - T) / 2.2, 0, 1)
    mix *= fade
    mix = np.tanh(mix * 1.15) / math.tanh(1.15)
    mix = mix[:, : int(total * SR)]
    pcm = (np.clip(mix.T, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(WORK / "mix.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print("bande-son :", WORK / "mix.wav")


def mux():
    OUTDIR.mkdir(exist_ok=True)
    out = OUTDIR / "ONIP-Pilotage-promo.mp4"
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", str(WORK / "video.mp4"), "-i", str(WORK / "mix.wav"),
                    "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", str(out)], check=True)
    print("film :", out)


if __name__ == "__main__":
    step = sys.argv[1]
    tl = timeline() if step in ("timeline", "all", "render", "stills", "audio") else None
    if step == "stills":
        stills([float(x) for x in sys.argv[3].split(",")])
    if step in ("render", "all"):
        render(tl)
    if step in ("audio", "all"):
        audio(tl)
    if step in ("mux", "all"):
        mux()
