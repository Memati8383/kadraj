"""Rebuild the four original CC0 recordings; no samples or external inputs."""
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'public'
RATE = 24000


def write(name, seconds, signal):
    with wave.open(str(ROOT / name), 'wb') as output:
        output.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        samples = (int(24000 * signal(i / RATE)) for i in range(int(seconds * RATE)))
        output.writeframes(b''.join(struct.pack('<h', sample) for sample in samples))


def tone(hz, t):
    return math.sin(math.tau * hz * t)


def score(t):
    chord = ((220, 330, 415, 494), (165, 247, 330, 392),
             (196, 294, 370, 440), (147, 220, 330, 370))[int(t / 2.5) % 4]
    beat = t % 0.625
    pluck = tone(chord[int(t / 0.625) % 4] * 2, beat) * math.exp(-7 * beat)
    pad = sum(tone(f, t) for f in chord) * math.sin(math.pi * (t % 2.5) / 2.5)
    return min(1, 50 - t) * (0.32 * pluck + 0.14 * pad)


write('niko/audio/score.wav', 50, score)
write('sfx/ding.wav', 1, lambda t: (tone(880, t) + 0.25 * tone(1762, t)) * math.exp(-7 * t))
write('sfx/record-scratch.wav', 0.6, lambda t: tone(360, t + 0.04 * tone(6, t)) * math.sin(math.pi * t / 0.6))
write('sfx/loading-lag.wav', 1, lambda t: tone(320 + int(8*t) * 40, t) * math.exp(-30 * (t % 0.125)))
