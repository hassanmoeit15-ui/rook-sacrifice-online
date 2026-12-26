"""Extra stingers and two more original music tracks, appended to src/audio_data.js (numpy + ffmpeg)."""
import base64, pathlib, subprocess, tempfile, wave
import numpy as np
SR = 22050; rng = np.random.default_rng(23); root = pathlib.Path(__file__).resolve().parent.parent
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda n: rng.uniform(-1, 1, n)
def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(q, 1)) ** 6) / (1 + (q / hi) ** 6); return np.fft.irfft(f, len(x))
norm = lambda x, p=0.9: x / (np.abs(x).max() + 1e-9) * p
def fade(x, a=0.005, r=0.1):
    x = x.copy(); na, nr = int(a * SR), int(r * SR); x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x
def echo(x, tail=1.0, mix=0.3):
    n = int(tail * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 5 / tail); m = len(x) + n
    wet = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m); out = norm(wet) * mix; out[:len(x)] += norm(x) * (1 - mix); return norm(out)
saw = lambda f: 2 * ((np.cumsum(f) / SR) % 1) - 1
def sting():
    t = T(1.1); x = sum(saw(f * (1 + 0.03 * np.sin(2 * np.pi * 31 * t)) * np.ones(len(t))) for f in (587, 622, 1244, 1318, 2489))
    hit = np.sin(2 * np.pi * 45 * t) * np.exp(-t * 6) * 4 + noise(len(t)) * np.exp(-t * 30) * 4
    return echo(fade(np.tanh(norm(x) * 3 + hit), 0.002, 0.5))
def shriek():
    t = T(1.0); f = 900 + 700 * t + 250 * np.sin(2 * np.pi * 17 * t) + band(noise(len(t)), 5, 60) * 2500
    x = saw(f) + saw(f * 1.51) + band(noise(len(t)), 2000, 7000) * 3; return echo(fade(np.tanh(x), 0.01, 0.4), 1.4, 0.4)
def bang():
    t = T(0.6); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((62, 9), (187, 14), (441, 22), (1190, 30))) + band(noise(len(t)), 100, 5000) * np.exp(-t * 35) * 3
    return echo(np.tanh(x * 1.5), 1.1, 0.35)
def whisper():
    t = T(1.8); x = band(noise(len(t)), 1500, 6000) * np.clip(np.sin(2 * np.pi * 3.3 * t) + 0.3 * np.sin(2 * np.pi * 8 * t), 0, 1); return echo(fade(x, 0.2, 0.5), 1.6, 0.5)
def shot():
    t = T(0.7); x = noise(len(t)) * np.exp(-t * 14) + np.sin(2 * np.pi * (110 * np.exp(-t * 9) + 40) * t) * np.exp(-t * 8) * 1.5
    return echo(np.tanh(x * 3), 0.9, 0.25)
hz = lambda s: 220 * 2 ** (s / 12)
def put(b, at, x, g):
    i = (int(at * SR) + np.arange(len(x))) % len(b); np.add.at(b, i, x * g)
def note(f, d, detune=0.004):
    t = T(d); return fade(sum(np.sin(2 * np.pi * f * (1 + k) * t + rng.uniform(0, 6)) for k in (-detune, 0, detune)), d * 0.25, d * 0.45)
def lullaby():  # an original detuned waltz
    b = np.zeros(int(18 * SR))
    for i, s in enumerate([7, 10, 14, 13, 10, 7, 8, 12, 15, 14, 8, 5, 3, 7, 10, 12, 11, 14]):
        t = T(2); put(b, i, np.sin(2 * np.pi * hz(s + 12) * t * (1 + 0.004 * np.sin(2 * np.pi * 0.4 * t))) * np.exp(-t * 2.2), 0.45)
    for i, s in enumerate([-17, -16, -21, -18, -17, -13]):
        put(b, i * 3, note(hz(s), 4), 0.14)
    return norm(b, 0.75)
def dread():
    b = np.zeros(int(20 * SR))
    for at, s in ((0, -29), (5, -28), (10, -31), (15, -30)):
        put(b, at, note(hz(s), 8, 0.012), 0.5); put(b, at + 2, note(hz(s + 18), 5, 0.02), 0.12)
    for i in range(20):
        t = T(0.5); put(b, i, np.sin(2 * np.pi * 42 * t) * np.exp(-t * 11), 0.8); put(b, i + 0.28, np.sin(2 * np.pi * 38 * t) * np.exp(-t * 13), 0.5)
    b += norm(band(noise(len(b)), 200, 900), 0.07); return norm(b, 0.75)
new = dict(sting=sting(), shriek=shriek(), bang=bang(), whisper=whisper(), shot=shot(), lullaby=lullaby(), dread=dread())
out = []
with tempfile.TemporaryDirectory() as d:
    for name, x in new.items():
        with wave.open(f'{d}/{name}.wav', 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{d}/{name}.wav', '-b:a', '56k', f'{d}/{name}.mp3'], check=True)
        out.append(f'AUDIO.{name} = "{base64.b64encode(pathlib.Path(f"{d}/{name}.mp3").read_bytes()).decode()}";')
(root / 'src/audio_extra.js').write_text('\n'.join(out) + '\n')
