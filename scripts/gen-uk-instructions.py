"""Озвучка умов із src/games/shared/uk-instructions.json голосом Piper (uk_UA-ukrainian_tts, CC0, спікер lada).

Створює лише відсутні public/audio/uk/<key>.mp3 і дописує ключі в uk-audio-manifest.ts.
Запуск (модель і .onnx.json із huggingface.co/rhasspy/piper-voices лежать у VOICE_DIR):
  docker run --rm -v "$PWD":/app -v VOICE_DIR:/voice python:3.12-slim sh -c \
    "apt-get update && apt-get install -y ffmpeg && pip install piper-tts && python /app/scripts/gen-uk-instructions.py"
"""
import json
import re
import subprocess
import tempfile
import wave
from pathlib import Path

from piper import PiperVoice
from piper.config import SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio" / "uk"
ROWS = ROOT / "src" / "games" / "shared" / "uk-instructions.json"
MANIFEST = ROOT / "src" / "games" / "shared" / "uk-audio-manifest.ts"

voice = PiperVoice.load("/voice/uk_UA-ukrainian_tts-medium.onnx")
config = SynthesisConfig(speaker_id=0, length_scale=1.2)
# гучність як в наявних файлах: середня близько -21 дБ, пік до -5 дБ
AF = ("areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.15,areverse,"
      "loudnorm=I=-19:TP=-4:LRA=7")

for _, key, text in json.loads(ROWS.read_text(encoding="utf-8")):
    path = OUT / f"{key}.mp3"
    if path.exists():
        continue
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        with wave.open(tmp.name, "wb") as wav:
            voice.synthesize_wav(text.replace("ʼ", "'").lower(), wav, syn_config=config)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-af", AF,
                        "-ar", "24000", "-ac", "1", "-b:a", "48k", str(path)], check=True)
    print("ok", key)

keys = sorted(p.stem for p in OUT.glob("*.mp3"))
head = MANIFEST.read_text(encoding="utf-8").split("new Set<string>([")[0]
MANIFEST.write_text(head + "new Set<string>([\n" + "".join(f"  '{k}',\n" for k in keys) + "]);\n", encoding="utf-8")
