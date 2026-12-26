"""Makes every sound, the music and the tape voices. Output: src/audio_data.js
Needs numpy, ffmpeg and espeak-ng. All sounds are synthesized here, nothing is sampled."""
import base64, pathlib, subprocess, tempfile, wave
import numpy as np
SR = 22050
rng = np.random.default_rng(7)
root = pathlib.Path(__file__).resolve().parent.parent
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda n: rng.uniform(-1, 1, n)
def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(q, 1)) ** 6) / (1 + (q / hi) ** 6)
    return np.fft.irfft(f, len(x))
norm = lambda x, p=0.9: x / (np.abs(x).max() + 1e-9) * p
def fade(x, a=0.01, r=0.1):
    x = x.copy(); na, nr = int(a * SR), int(r * SR)
    x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x
def reverb(x, tail=1.2, mix=0.35):
    n = int(tail * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 5 / tail)
    m = len(x) + n
    wet = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(band(ir, 200, 4000), m), m)
    out = norm(wet) * mix; out[:len(x)] += norm(x) * (1 - mix); return norm(out)
def voice(d, f0, f1, rough, formants):
    t = T(d); f = np.linspace(f0, f1, len(t)) * (1 + rough * band(noise(len(t)), 5, 40) * 4)
    ph = np.cumsum(f) / SR
    src = 2 * (ph % 1) - 1 + 0.6 * (2 * ((ph * 1.013) % 1) - 1) + 0.5 * noise(len(t))
    return sum(band(src, a, b) * g for a, b, g in formants)
def scream():
    x = voice(1.5, 420, 950, 0.25, [(600, 1100, 1), (1400, 2600, .9), (3000, 4500, .4)])
    return reverb(fade(np.tanh(norm(x) * 4), 0.02, 0.4))
def growl():
    x = voice(1.8, 70, 48, 0.3, [(60, 350, 1), (400, 800, .7), (1500, 2500, .15)])
    am = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 23 * T(1.8)))
    return reverb(fade(np.tanh(norm(x) * 3) * am, 0.3, 0.6), 1.0, 0.25)
def laugh():
    parts = []
    for i in range(7):
        parts += [fade(voice(0.14, 190 - i * 13, 120 - i * 8, 0.15, [(300, 900, 1), (1100, 1800, .5)]), 0.01, 0.07), np.zeros(int(0.07 * SR))]
    return reverb(np.concatenate(parts), 1.6, 0.45)
def step():
    t = T(0.35); x = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 18) + band(noise(len(t)), 80, 700) * np.exp(-t * 25) * 2
    return reverb(x, 0.6, 0.25)
def creak():
    t = T(1.8); f = 90 + 60 * np.sin(2 * np.pi * 0.7 * t) + 25 * band(noise(len(t)), 2, 15) * 6
    pulses = (np.diff(np.floor(np.cumsum(f) / SR), prepend=0) > 0) * (1 + noise(len(t)))
    return reverb(fade(band(pulses, 500, 2600), 0.1, 0.3), 0.9, 0.3)
def paper():
    t = T(0.5); env = np.abs(band(noise(len(t)), 5, 30)); return fade(norm(band(noise(len(t)), 2000, 8000) * env * np.exp(-t * 4)), 0.005, 0.1)
def note(f, d, kind='box'):
    t = T(d)
    if kind == 'box':  # music box
        return (np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*6)) * np.exp(-t * 2.4)
    w = sum(np.sin(2*np.pi*f*(1+dt)*t + rng.uniform(0, 6)) for dt in (-.004, 0, .005))
    return fade(w, d * 0.3, d * 0.4)
hz = lambda semi: 220 * 2 ** (semi / 12)
def put(buf, at, x, g):  # wraps around so loops are seamless
    i = (int(at * SR) + np.arange(len(x))) % len(buf); np.add.at(buf, i, x * g)
def theme():  # original slow melody in A minor
    b = np.zeros(int(19.2 * SR))
    for i, s in enumerate([12, 15, 19, 18, 12, 15, 20, 19, 17, 15, 14, 8, 11, 14, 12, 11]):
        put(b, i * 1.2, note(hz(s), 2.4), 0.5)
    for i, s in enumerate([-12, -16, -19, -13]):
        put(b, i * 4.8, note(hz(s), 6, 'pad'), 0.12); put(b, i * 4.8, note(hz(s + 7), 6, 'pad'), 0.06)
    return norm(b, 0.8)
def ambient():
    b = np.zeros(int(16 * SR))
    for at, s, g in [(0, -24, .5), (5, -23, .3), (8, -24, .4), (12, -18, .2)]:
        put(b, at, note(hz(s), 7, 'pad'), g)
    b += norm(band(noise(len(b)), 100, 500), 0.12)
    for at, s in [(3.1, 27), (10.4, 28)]:
        put(b, at, note(hz(s), 3), 0.07)
    return norm(b, 0.7)
def chase():
    b = np.zeros(int(9.6 * SR))
    for i in range(32):
        t = T(0.28); put(b, i * 0.3, np.sin(2*np.pi*(90*np.exp(-t*25)+40)*t) * np.exp(-t*12), 0.9 if i % 4 != 3 else 0.6)
        put(b, i * 0.3 + 0.15, fade(band(noise(int(.08*SR)), 3000, 8000), .002, .06), 0.3)
        put(b, i * 0.3, fade(note(hz([-12, -12, -11, -12, -12, -6, -11, -12][i % 8]), 0.3, 'pad'), .01, .1), 0.22)
    for at in (2.4, 7.2):
        put(b, at, note(hz(13), 2.2, 'pad') + note(hz(14), 2.2, 'pad'), 0.09)
    return norm(b, 0.85)
def read(path):
    with wave.open(str(path)) as w:
        assert w.getframerate() == SR
        return np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
TAPES = [
 "Chat, some guest just challenged me. No name, no rating, no country. His clock already says zero. Whatever. One more game, then bed.",
 "I gave him my rook. I thought it was brilliant. He did not take it. He just typed: now it is my turn to look. My camera light turned red, and it will not turn off.",
 "I found out who he is. Every player who ever rage quit left something behind, and it all moved into one opponent. If you hear this, do not resign. Finish the game. I did not."]
def tape(text):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['espeak-ng', '-v', 'en-us+m3', '-s', '135', '-p', '32', '-w', f'{d}/a.wav', text], check=True)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{d}/a.wav', '-ar', str(SR), '-ac', '1', f'{d}/b.wav'], check=True)
        x = read(f'{d}/b.wav')
    x = np.tanh(band(x, 300, 3200) * 3)
    wob = np.arange(len(x)) + 25 * np.sin(2 * np.pi * 0.8 * np.arange(len(x)) / SR)
    x = np.interp(wob, np.arange(len(x)), x)
    return norm(x + band(noise(len(x)), 2000, 6000) * 0.07, 0.8)
sounds = dict(scream=scream(), growl=growl(), laugh=laugh(), step=step(), creak=creak(), paper=paper(),
              theme=theme(), ambient=ambient(), chase=chase(), **{f'tape{i}': tape(t) for i, t in enumerate(TAPES)})
out = []
with tempfile.TemporaryDirectory() as d:
    for name, x in sounds.items():
        with wave.open(f'{d}/{name}.wav', 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{d}/{name}.wav', '-b:a', '56k', f'{d}/{name}.mp3'], check=True)
        out.append(f'{name}:"{base64.b64encode(pathlib.Path(f"{d}/{name}.mp3").read_bytes()).decode()}"')
(root / 'src/audio_data.js').write_text('const AUDIO = {' + ',\n'.join(out) + '};\n')
