"""Génère la voix off scène par scène et mesure les durées.

Moteur 1 : voix neuronale Microsoft (edge-tts, en ligne) — la plus naturelle.
Moteur 2 (repli hors ligne) : Piper, voix masculine française « tom ».

Usage : python promo/voice.py <dossier_sortie> [--piper <modele.onnx>]
Produit <id>.wav par scène et durations.json.
"""
import asyncio, json, subprocess, sys, wave
from pathlib import Path
import imageio_ffmpeg

HERE = Path(__file__).parent
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
PIPER = sys.argv[sys.argv.index("--piper") + 1] if "--piper" in sys.argv else None
FF = imageio_ffmpeg.get_ffmpeg_exe()
cfg = json.loads((HERE / "script.json").read_text(encoding="utf-8"))

# Coupe-bas, compression douce, chaleur et présence, suppression des silences de début/fin.
MASTER = ("highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,"
          "equalizer=f=160:t=q:w=1:g=2.5,equalizer=f=4500:t=q:w=1.2:g=2,"
          "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
          "silenceremove=start_periods=1:start_threshold=-50dB,areverse")


async def edge(text, path):
    import edge_tts
    await edge_tts.Communicate(text, cfg["voice"], rate=cfg["rate"], pitch=cfg["pitch"]).save(str(path))


def piper(text, path, voice):
    from piper import SynthesisConfig
    # Débit posé, intonation un peu plus vivante que par défaut
    conf = SynthesisConfig(length_scale=1.08, noise_scale=0.62, noise_w_scale=0.85)
    with wave.open(str(path), "wb") as wf:
        first = True
        for chunk in voice.synthesize(text, syn_config=conf):
            if first:
                wf.setnchannels(chunk.sample_channels)
                wf.setsampwidth(chunk.sample_width)
                wf.setframerate(chunk.sample_rate)
                first = False
            wf.writeframes(chunk.audio_int16_bytes)
            # respiration entre les phrases
            wf.writeframes(b"\x00\x00" * int(chunk.sample_rate * 0.32))


def main():
    use_piper = PIPER is not None
    voice = None
    if not use_piper:
        try:
            asyncio.run(edge("Test.", OUT / "_test.mp3"))
        except Exception as e:  # service injoignable
            print("edge-tts indisponible :", type(e).__name__, "→ repli Piper")
            use_piper = True
    if use_piper:
        from piper import PiperVoice
        model = PIPER or str(HERE / "fr_FR-tom-medium.onnx")
        voice = PiperVoice.load(model)

    durations = {}
    for sc in cfg["scenes"]:
        raw = OUT / f"{sc['id']}.raw.{'wav' if use_piper else 'mp3'}"
        wav = OUT / f"{sc['id']}.wav"
        text = sc.get("piper_text", sc["text"]) if use_piper else sc["text"]
        if use_piper:
            piper(text, raw, voice)
        else:
            asyncio.run(edge(text, raw))
        subprocess.run([FF, "-y", "-loglevel", "error", "-i", str(raw), "-af", MASTER, "-ar", "48000", "-ac", "2", str(wav)], check=True)
        with wave.open(str(wav)) as w:
            durations[sc["id"]] = round(w.getnframes() / w.getframerate(), 3)
        print(sc["id"], durations[sc["id"]])
    (OUT / "durations.json").write_text(json.dumps({"engine": "piper" if use_piper else "edge", "scenes": durations}, indent=2), encoding="utf-8")
    print("moteur", "piper" if use_piper else "edge", "· total voix", round(sum(durations.values()), 1), "s")


main()
