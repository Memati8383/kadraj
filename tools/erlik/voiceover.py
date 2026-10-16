import json
import math
import os
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VO = ROOT / "public" / "erlik" / "vo"
VO.mkdir(parents=True, exist_ok=True)

LINES = {
    "01": "Sahadaki her cihaz. Tek bir komuta merkezi.",
    "02": "Erlik, Android filonuzu tek bir panelden yönetmeniz için tasarlandı. Kurulumdan sahaya, her şey kontrolünüzde.",
    "03": "Cihazlarınızı anlık olarak izleyin. Bağlantı durumu, batarya ve son görülme bilgisi. Hepsi tek listede.",
    "04": "Canlı ekran, dokunmatik kontrol ve uzaktan komutlarla cihaz her an elinizin altında.",
    "05": "Dosyalarınıza erişin, konumunu takip edin, geçmişi inceleyin. Tek tıkla, tek ekranda.",
    "06": "Kendi ajanınızı paketleyin. Uygulamayı saniyeler içinde üretin ve cihazlara kurun.",
    "07": "Uçtan uca şifreli tünel, ayrıntılı kayıtlar ve tam denetim. Veriniz yalnızca sizde kalır.",
    "08": "Erlik. Tek panel. Tek komuta. Filonuzu bugün devralın.",
}


def synthesize(key: str, text: str) -> Path:
    raw = VO / f"raw-{key}.wav"
    subprocess.run(
        ["antalia-mini.exe", "-o", str(raw), text],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return raw


def pad_and_write(raw: Path, out: Path, pre=0.35, post=0.25):
    with wave.open(str(raw), "rb") as w:
        channels = w.getnchannels()
        width = w.getsampwidth()
        rate = w.getframerate()
        frames = w.readframes(w.getnframes())
        assert width == 2, f"expected 16-bit, got {width * 8}-bit"
        pre_frames = int(pre * rate)
        post_frames = int(post * rate)
        silence = b"\x00\x00" * channels
        with wave.open(str(out), "wb") as o:
            o.setnchannels(channels)
            o.setsampwidth(2)
            o.setframerate(rate)
            o.writeframes(silence * pre_frames)
            o.writeframes(frames)
            o.writeframes(silence * post_frames)
    with wave.open(str(out), "rb") as w:
        return w.getnframes() / w.getframerate()


def main():
    timings = {}
    for key, text in LINES.items():
        raw = synthesize(key, text)
        dur = pad_and_write(raw, VO / f"{key}.wav")
        timings[key] = round(dur, 3)
        raw.unlink(missing_ok=True)
        print(f"{key}: {dur:.2f}s  ({len(text)} chars)")

    out = ROOT / "src" / "videos" / "erlik" / "vo-timings.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(timings, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"total voice: {sum(timings.values()):.2f}s -> {out}")


if __name__ == "__main__":
    main()
