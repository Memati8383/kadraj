"""Synthesises the ambient score and UI sound design for the Erlik film."""

import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "erlik" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
SR = 48000
rng = np.random.default_rng(7)


def write_wav(path: Path, stereo: np.ndarray):
    data = np.clip(stereo, -1.0, 1.0)
    pcm = (data * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def fade(signal: np.ndarray, fade_in: float, fade_out: float) -> np.ndarray:
    n = len(signal)
    fi = min(n, int(fade_in * SR))
    fo = min(n, int(fade_out * SR))
    env = np.ones(n)
    if fi:
        env[:fi] = np.linspace(0, 1, fi) ** 2
    if fo:
        env[-fo:] = np.linspace(1, 0, fo) ** 2
    if signal.ndim == 2:
        env = env[:, None]
    return signal * env


def pad_note(freq: float, dur: float, amp: float) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    vibrato = 1 + 0.0015 * np.sin(2 * np.pi * 0.13 * t + rng.random() * 6)
    wave_ = (
        np.sin(2 * np.pi * freq * vibrato * t)
        + 0.32 * np.sin(2 * np.pi * freq * 2.002 * t)
        + 0.12 * np.sin(2 * np.pi * freq * 3.001 * t)
    )
    attack = np.minimum(1.0, t / 2.2)
    release = np.minimum(1.0, (dur - t) / 2.6)
    return wave_ * attack * release * amp


def bandpassed_noise(dur: float, low: float, high: float, amp: float) -> np.ndarray:
    n = int(dur * SR)
    noise = rng.normal(0, 1, n)
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(n, 1 / SR)
    mask = np.zeros_like(freqs)
    band = (freqs >= low) & (freqs <= high)
    mask[band] = 1.0
    # soften edges
    edge = (freqs >= low * 0.7) & (freqs < low)
    mask[edge] = np.linspace(0, 1, edge.sum())
    edge = (freqs > high) & (freqs <= high * 1.4)
    mask[edge] = np.linspace(1, 0, edge.sum())
    filtered = np.fft.irfft(spec * mask, n)
    filtered /= np.max(np.abs(filtered)) + 1e-9
    return filtered * amp


def make_music(dur: float = 66.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    left = np.zeros(n)
    right = np.zeros(n)

    chords = [
        [110.00, 164.81, 261.63],
        [87.31, 130.81, 220.00],
        [130.81, 196.00, 261.63],
        [98.00, 146.83, 246.94],
        [110.00, 164.81, 261.63],
        [87.31, 130.81, 220.00],
        [130.81, 196.00, 261.63],
        [98.00, 146.83, 246.94],
    ]
    seg = 8.0
    start = 0.0
    for i, chord in enumerate(chords):
        for j, freq in enumerate(chord):
            note = pad_note(freq, seg + 2.5, 0.11 / (j + 1))
            s = int(start * SR)
            e = min(n, s + len(note))
            pan = 0.5 + 0.32 * (j - 1)
            left[s:e] += note[: e - s] * (1 - pan)
            right[s:e] += note[: e - s] * pan
        start += seg

    # deep drone
    drone = np.sin(2 * np.pi * 55 * t) * (0.05 + 0.02 * np.sin(2 * np.pi * 0.05 * t))
    left += drone
    right += drone

    # airy wash
    wash = bandpassed_noise(dur, 500, 3200, 0.018)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.035 * t - 1.2)
    left += wash * swell
    right += np.roll(wash, 2400) * swell

    # slow heartbeat pulse every 2 seconds
    pulse_n = int(0.42 * SR)
    pulse_t = np.arange(pulse_n) / SR
    pulse = np.sin(2 * np.pi * 62 * pulse_t) * np.exp(-pulse_t * 9) * 0.10
    for beat in np.arange(1.0, dur - 2.0, 2.0):
        s = int(beat * SR)
        left[s : s + pulse_n] += pulse
        right[s : s + pulse_n] += pulse

    music = np.stack([left, right], axis=1)
    music = fade(music, 2.5, 4.0)
    peak = np.max(np.abs(music))
    music = music / peak * 0.55
    return music


def make_whoosh() -> np.ndarray:
    dur = 0.9
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = bandpassed_noise(dur, 300, 5200, 0.6)
    env = np.exp(-((t - 0.35) ** 2) / (2 * 0.16**2))
    sweep = np.sin(2 * np.pi * (900 * np.exp(-t * 3.1) + 90) * t) * env * 0.18
    sig = (noise * env + sweep).astype(np.float64)
    sig = fade(sig, 0.02, 0.15)
    sig /= np.max(np.abs(sig)) + 1e-9
    sig *= 0.7
    pan = np.linspace(0.2, 0.8, n)
    return np.stack([sig * (1 - pan), sig * pan], axis=1)


def make_click() -> np.ndarray:
    dur = 0.09
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 70) * 0.35
    tick = rng.normal(0, 1, n) * np.exp(-t * 160) * 0.15
    sig = fade(tone + tick, 0.001, 0.03)
    sig /= np.max(np.abs(sig)) + 1e-9
    sig *= 0.55
    return np.stack([sig, sig], axis=1)


def make_riser() -> np.ndarray:
    dur = 2.4
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = bandpassed_noise(dur, 400, 8000, 0.5)
    env = (t / dur) ** 2
    tone = np.sin(2 * np.pi * (110 + 640 * (t / dur) ** 2) * t) * env * 0.18
    sig = (noise * env + tone) * 0.7
    sig = fade(sig, 0.05, 0.25)
    sig /= np.max(np.abs(sig)) + 1e-9
    sig *= 0.6
    pan = np.linspace(0.5, 0.5, n)
    return np.stack([sig * (1 - pan), sig * pan], axis=1)


def main():
    write_wav(OUT / "music.wav", make_music())
    write_wav(OUT / "whoosh.wav", make_whoosh())
    write_wav(OUT / "click.wav", make_click())
    write_wav(OUT / "riser.wav", make_riser())
    for f in sorted(OUT.glob("*.wav")):
        print(f.name, round(f.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
