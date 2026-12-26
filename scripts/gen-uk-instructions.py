"""Озвучка умов із src/games/shared/uk-instructions.json тим самим голосом, що й решта гри
(edge-tts, uk-UA-PolinaNeural). Створює лише відсутні public/audio/uk/<key>.mp3 і дописує маніфест.
Запуск: python scripts/gen-uk-instructions.py   (потрібні edge-tts і ffmpeg)
"""
import asyncio
import importlib.util
import json
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("gen_uk_audio", ROOT / "scripts" / "gen-uk-audio.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
ROWS = ROOT / "src" / "games" / "shared" / "uk-instructions.json"


async def main() -> None:
    for _, key, text in json.loads(ROWS.read_text(encoding="utf-8")):
        path = base.OUT / f"{key}.mp3"
        if path.exists():
            continue
        await edge_tts.Communicate(text, base.VOICE, rate=base.RATE_PHRASE).save(str(path))
        base.trim_tail(path)
        print("ok", key)
    keys = sorted(p.stem for p in base.OUT.glob("*.mp3"))
    head = base.MANIFEST.read_text(encoding="utf-8").split("new Set<string>([")[0]
    base.MANIFEST.write_text(head + "new Set<string>([\n" + "".join(f"  '{k}',\n" for k in keys) + "]);\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
