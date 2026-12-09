"""Kadraj yerel TTS koprusu: EMA Lightning ve Piper.

Rust tarafi bu betigi `python kadraj_tts.py --engine ...` seklinde cagirir.
Metin ve cikti yollari argumanla verilir; boylece Turkce karakterler ve
Windows tirnak kacislariyla ugrasmak gerekmez.
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

PIPER_VOICE = "tr_TR-dfki-medium"


def read_text(path: Path) -> str:
    try:
        text = path.read_text(encoding="utf-8").strip()
    except OSError as error:
        raise SystemExit(f"Metin okunamadi: {error}")
    if not text:
        raise SystemExit("Metin bos.")
    return text


def default_piper_dir() -> Path:
    local = os.environ.get("LOCALAPPDATA")
    if local:
        return Path(local) / "Kadraj" / "tts" / "piper"
    return Path.home() / ".kadraj" / "tts" / "piper"


def ensure_piper_voice(directory: Path) -> tuple[Path, Path]:
    model = directory / f"{PIPER_VOICE}.onnx"
    config = directory / f"{PIPER_VOICE}.onnx.json"
    if model.is_file() and config.is_file():
        return model, config

    directory.mkdir(parents=True, exist_ok=True)
    print(f"[kadraj] {PIPER_VOICE} indiriliyor...", flush=True)
    subprocess.run(
        [
            sys.executable,
            "-m",
            "piper.download_voices",
            PIPER_VOICE,
            "--download-dir",
            str(directory),
        ],
        check=True,
    )
    if not model.is_file() or not config.is_file():
        raise SystemExit("Piper modeli indirilemedi.")
    return model, config


def run_ema(text: str, out: Path, speed: float, seed: int) -> None:
    from ema_lightning import EMA

    tts = EMA()
    speech = tts.say(text, speed=speed, seed=seed, sample_rate=48000, path=str(out))
    duration = getattr(speech, "duration", None)
    if duration is not None:
        print(f"[kadraj] EMA {float(duration):.2f}s", flush=True)


def run_piper(text_path: Path, out: Path, speed: float, directory: Path) -> None:
    model, config = ensure_piper_voice(directory)
    length_scale = 1.0 / speed
    subprocess.run(
        [
            sys.executable,
            "-m",
            "piper",
            "-m",
            str(model),
            "-c",
            str(config),
            "-i",
            str(text_path),
            "-f",
            str(out),
            "--length-scale",
            f"{length_scale:.3f}",
        ],
        check=True,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Kadraj TTS bridge")
    parser.add_argument("--engine", required=True, choices=["ema", "piper"])
    parser.add_argument("--text-file", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--speed", type=float, default=1.0)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--piper-dir", default=None)
    args = parser.parse_args()

    speed = min(1.2, max(0.8, args.speed))
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    text_path = Path(args.text_file)
    text = read_text(text_path)

    if args.engine == "ema":
        run_ema(text, out, speed, args.seed)
    else:
        directory = Path(args.piper_dir) if args.piper_dir else default_piper_dir()
        run_piper(text_path, out, speed, directory)

    if not out.is_file() or out.stat().st_size == 0:
        raise SystemExit("Ses dosyasi olusmadi.")
    print(f"[kadraj] ok {out.stat().st_size} bytes", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
