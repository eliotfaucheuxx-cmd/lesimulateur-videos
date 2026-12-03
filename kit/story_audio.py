# Son générique du format « Dans cette ville » (tout synthétisé) : nappe mystère, pulsation qui monte, whoosh à chaque plan, impacts sur les plans « hit ». -14 LUFS.
import json, subprocess, sys, unicodedata, re
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter, sosfilt

EP = sys.argv[1] if len(sys.argv) > 1 else 'p02'
SR = 48000
W = json.load(open(EP + '/words.json'))
norm = lambda s: re.sub(r"[^a-z0-9']", '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def TP(phrase, n=1):
    q = [norm(x) for x in phrase.split()]; k = 0
    for i in range(len(W) - len(q) + 1):
        if all(norm(W[i + j]['w']) == q[j] for j in range(len(q))):
            k += 1
            if k == n: return W[i]['t0']
    raise KeyError(phrase)
END = float(json.load(open(EP + '/meta.json'))['K']['end'])
N = int(END * SR) + SR
rng = np.random.default_rng(12)
t_ = lambda n: np.arange(n) / SR
def lp(x, fc, o=2): b, a = butter(o, min(fc, SR / 2 - 100) / (SR / 2)); return lfilter(b, a, x)
def hp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), 'high'); return lfilter(b, a, x)
def bp(x, f0, f1, o=2): sos = butter(o, [f0 / (SR / 2), min(f1, SR / 2 - 100) / (SR / 2)], 'band', output='sos'); return sosfilt(sos, x)
def env(n, a=0.005, d=0.3): t = t_(n); return np.minimum(1, t / max(a, 1e-5)) * np.exp(-t / d)
def add(buf, x, t, g=1.0):
    i = int(t * SR)
    if i < 0: x = x[-i:]; i = 0
    if i >= len(buf): return
    x = x[: len(buf) - i]; buf[i:i + len(x)] += x * g
def fade_seg(n, fi, fo): w = np.ones(n); a = int(fi * SR); b = int(fo * SR); w[:a] = np.linspace(0, 1, a) if a else 1; w[n - b:] = np.linspace(1, 0, b) if b else 1; return w
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
music = np.zeros(N); sfx = np.zeros(N); amb = np.zeros(N)

# ---------------- instruments
def pad(notes, dur, bright=900, g=0.12):
    n = int(dur * SR); t = t_(n); x = np.zeros(n)
    for m in notes:
        f = mtof(m)
        for d in (-0.08, 0.0, 0.07):
            ph = rng.uniform(0, 1)
            x += 2 * ((t * f * (1 + d / 100) + ph) % 1) - 1
    x = lp(x / (3 * len(notes)), bright)
    return x * fade_seg(n, min(0.8, dur / 3), min(1.0, dur / 3)) * g
def sub(f, dur, g=0.5, a=0.02, d=None):
    n = int(dur * SR); t = t_(n); x = np.sin(2 * np.pi * f * t)
    return x * (env(n, a, d) if d else fade_seg(n, a, 0.2)) * g
def pluck(m, dur=0.5, g=0.12):
    n = int(dur * SR); t = t_(n); f = mtof(m)
    x = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 8) + 0.25 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 14))
    return x * env(n, 0.003, dur * 0.35) * g
def tick(hi=True):
    n = int(0.03 * SR); x = hp(rng.uniform(-1, 1, n), 3000 if hi else 1500) * env(n, 0.0005, 0.006)
    return x * 0.9
def heart():
    out = np.zeros(int(0.6 * SR))
    for k, (dt, a) in enumerate([(0, 1.0), (0.22, 0.7)]):
        n = int(0.18 * SR); t = t_(n); x = np.sin(2 * np.pi * (45 + 30 * np.exp(-t * 30)) * t) * env(n, 0.004, 0.05) * a
        add(out, x, dt)
    return out
def riser(dur, f0=200, f1=4000, g=0.25):
    n = int(dur * SR); x = rng.uniform(-1, 1, n); out = np.zeros(n); blk = 1024
    for k in range(0, n, blk):
        u = k / n; fc = f0 * (f1 / f0) ** u
        out[k:k + blk] = bp(x[k:k + blk + 0], fc * 0.7, fc * 1.4, 1)[: len(out[k:k + blk])]
    t = t_(n); tone = np.sin(2 * np.pi * np.cumsum(80 * (8) ** (t / dur)) / SR) * 0.3
    return (out * 0.8 + tone) * (t / dur) ** 2 * g
def whoosh(dur=0.45, g=0.3):
    n = int(dur * SR); x = rng.uniform(-1, 1, n); u = np.linspace(0, 1, n); out = np.zeros(n); blk = 512
    for k in range(0, n, blk):
        fc = 300 + 2500 * np.sin(np.pi * u[k]); out[k:k + blk] = lp(x[k:k + blk], fc)[: len(out[k:k + blk])]
    return out * np.sin(np.pi * u) ** 2 * g
def hit(g=0.8):  # cinematic impact (braam-ish)
    n = int(2.5 * SR); t = t_(n)
    x = np.sin(2 * np.pi * (38 + 40 * np.exp(-t * 6)) * t) * env(n, 0.002, 0.9)
    x += lp(rng.uniform(-1, 1, n), 300) * env(n, 0.002, 0.5) * 0.8
    for m in (36, 43, 48):
        f = mtof(m); x += lp(np.sign(np.sin(2 * np.pi * f * t)), 700) * env(n, 0.01, 0.8) * 0.12
    return x * g
def boom(g=1.0):
    n = int(4.0 * SR); t = t_(n)
    crack = hp(rng.uniform(-1, 1, n), 800) * env(n, 0.0005, 0.04) * 1.2
    body = np.sin(2 * np.pi * (28 + 50 * np.exp(-t * 4)) * t) * env(n, 0.003, 1.3) * 1.3
    rumble = lp(rng.uniform(-1, 1, n), 180, 3) * env(n, 0.01, 1.6) * 2.2
    mid = lp(hp(rng.uniform(-1, 1, n), 120), 1200) * env(n, 0.002, 0.35) * 0.9
    return (crack + body + rumble + mid) * g
def glass(dur=2.0, density=260, g=0.5, slow=1.0):
    n = int(dur * SR); out = np.zeros(n)
    burst = hp(rng.uniform(-1, 1, int(0.25 * SR)), 2500) * env(int(0.25 * SR), 0.001, 0.06 * slow)
    add(out, burst, 0, 0.8)
    for k in range(density):
        tt = rng.exponential(0.25 * slow) + (0 if k < density * 0.6 else rng.uniform(0.2, 1.2) * slow)
        if tt > dur - 0.2: continue
        f = rng.uniform(2200, 9000) / slow; m = int(0.25 * SR); tm = t_(m)
        x = np.sin(2 * np.pi * f * tm) * env(m, 0.0005, rng.uniform(0.02, 0.09) * slow)
        add(out, x, tt, rng.uniform(0.05, 0.25))
    return out * g
def alarm(dur, g=0.06, f=(880, 660), rate=2.2):
    n = int(dur * SR); t = t_(n); sel = (np.floor(t * rate) % 2).astype(bool)
    fr = np.where(sel, f[0], f[1]); x = np.sign(np.sin(2 * np.pi * np.cumsum(fr) / SR))
    return lp(x, 3000) * fade_seg(n, 0.3, 0.6) * g
def ring(dur, f=7200, g=0.05): n = int(dur * SR); return np.sin(2 * np.pi * f * t_(n)) * env(n, 0.01, dur * 0.4) * g
def birds(dur, g=0.05):
    n = int(dur * SR); out = np.zeros(n)
    for k in range(int(dur * 2.2)):
        st = rng.uniform(0, dur - 0.4); f0 = rng.uniform(2500, 4200); m = int(rng.uniform(0.06, 0.14) * SR); tm = t_(m)
        x = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.25 * np.sin(tm * 60))) / SR) * np.sin(np.pi * tm / tm[-1]) ** 2
        for r in range(rng.integers(1, 4)): add(out, x, st + r * 0.11, rng.uniform(0.3, 1))
    return out * g
def city(dur, g=0.08):
    n = int(dur * SR); x = lp(rng.uniform(-1, 1, n), 500, 2) * 1.5 + lp(rng.uniform(-1, 1, n), 2500) * 0.15
    return x * fade_seg(n, 0.4, 0.4) * g
def sizzle(dur, g=0.06):
    n = int(dur * SR); t = t_(n); x = bp(rng.uniform(-1, 1, n), 3000, 9000) * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t))
    return x * (t / dur) ** 1.5 * g
def space_rumble(dur, g=0.25):
    n = int(dur * SR); t = t_(n)
    x = lp(rng.uniform(-1, 1, n), 120, 3) * 3 + np.sin(2 * np.pi * 42 * t) * 0.4 + bp(rng.uniform(-1, 1, n), 600, 1800) * 0.25 * (t / dur)
    return x * fade_seg(n, 0.3, 0.3) * g
def pop(g=0.25):
    n = int(0.12 * SR); t = t_(n); return np.sin(2 * np.pi * (380 + 600 * np.exp(-t * 40)) * t) * env(n, 0.001, 0.04) * g
def piano(m, dur=2.5, g=0.15):
    n = int(dur * SR); t = t_(n); f = mtof(m); x = np.zeros(n)
    for h, a in [(1, 1), (2, 0.45), (3, 0.2), (4, 0.12)]: x += a * np.sin(2 * np.pi * f * h * t) * np.exp(-t * (1.2 + h * 0.8))
    return x * env(n, 0.004, dur) * g


def pulse(t0, t1, bpm, root, chords, g=0.07, plk=True):
    beat = 60 / bpm; t = t0; ci = 0
    seq = [0, 7, 3, 7, 0, 10, 3, 7]
    while t < t1 - 0.05:
        ch = chords[ci % len(chords)]; d = min(4 * beat, t1 - t)
        if d < 0.45: break
        add(music, pad(ch, d + 0.3, 1000, g), t)
        add(music, sub(mtof(ch[0] - 12), d, 0.16, 0.02), t)
        if plk:
            for j in range(8):
                if t + j * beat / 2 < t1: add(music, pluck(root + 24 + seq[j], 0.4, 0.055), t + j * beat / 2)
        t += 4 * beat; ci += 1
Dm = [[38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52], [33, 40, 45, 49]]



def waves(dur, g=0.15):
    n = int(dur * SR); t = t_(n); x = lp(rng.uniform(-1, 1, n), 600) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.18 * t) ** 2)
    return x * fade_seg(n, 0.3, 0.3) * g * 3
def coo(g=0.25):
    n = int(0.55 * SR); t = t_(n); f = 520 + 80 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 2)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-((t - 0.22) / 0.16) ** 2)
    return lp(x, 1500) * g
def gull(g=0.18):
    n = int(0.5 * SR); t = t_(n); f = 1900 - 900 * t / 0.5 + 300 * np.sin(2 * np.pi * 14 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return bp(x, 700, 4000) * np.exp(-((t - 0.18) / 0.14) ** 2) * g
def knock(g=0.6):
    n = int(0.25 * SR); t = t_(n); x = np.sin(2 * np.pi * 180 * t) * np.exp(-t * 40) + bp(rng.uniform(-1, 1, n), 600, 3000) * np.exp(-t * 60) * 0.5
    return x * g
def plop(f=600, g=0.25):
    n = int(0.18 * SR); t = t_(n); ff = f * (1 + 1.5 * np.exp(-t * 30))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t * 22) * g

def creak(dur, g=0.3):
    n = int(dur * SR); t = t_(n); f = 70 + 25 * np.sin(2 * np.pi * 0.7 * t) + 15 * rng.uniform(-1, 1, n).cumsum() / np.sqrt(np.arange(1, n + 1))
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.3 + lp(rng.uniform(-1, 1, n), 300) * 2
    return lp(x, 1200) * fade_seg(n, 0.1, 0.4) * g
def jet(dur, g=0.12):
    n = int(dur * SR); t = t_(n); x = lp(rng.uniform(-1, 1, n), 900, 2) * 2 + bp(rng.uniform(-1, 1, n), 1500, 4000) * 0.3
    return x * np.sin(np.pi * t / dur) ** 1.5 * g


# ---------------- SCORE générique (la mineur, 116 bpm) piloté par pNN/meta.json (plans) et pNN/spec.json
SPEC = json.load(open(EP + '/spec.json')); META = json.load(open(EP + '/meta.json'))
SHOTS = [(float(s[0]), sp) for s, sp in zip(META['shots'], SPEC['shots'])]
hits = [t for t, sp in SHOTS if sp.get('hit')]
t_mid = SHOTS[len(SHOTS) // 3][0]; t_rev = hits[0] if hits else SHOTS[2 * len(SHOTS) // 3][0]; t_last = SHOTS[-1][0]
def musicbox(m, g=0.06):
    n = int(1.8 * SR); t = t_(n); f = 440 * 2 ** ((m - 69) / 12)
    x = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 3.01 * t) + 0.2 * np.sin(2 * np.pi * f * 4.2 * t)) * np.exp(-t / 0.5)
    return x * g * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))
def drone(dur, f=55, g=0.2):
    n = int(dur * SR); t = t_(n); x = sum(np.sin(2 * np.pi * f * k * t + k) / k for k in (1, 1.5, 2.01, 3.02)) + 0.4 * lp(rng.uniform(-1, 1, n), 200)
    return lp(x, 600) * fade_seg(n, 1.0, 1.0) * g * (0.8 + 0.2 * np.sin(2 * np.pi * 0.13 * t))
if SPEC.get('mood') == 'horror':
    add(music, hit(0.6), 0.0); add(sfx, whoosh(0.5, 0.3), 0.0); add(sfx, whoosh(0.5, 0.22)[::-1].copy(), END - 0.55)
    add(music, drone(END, 49, 0.16), 0.0); add(music, drone(END - t_rev, 46.2, 0.14), t_rev)
    mel = [76, 79, 83, 81, 79, 76, 74, 76, 71, 74, 76, 74]
    k = 0; tt = 0.3
    while tt < t_rev - 0.5: add(music, musicbox(mel[k % len(mel)], 0.05), tt); k += 1; tt += 0.42
    tt = t_rev + 0.6
    while tt < END - 1.0: add(music, musicbox(mel[k % len(mel)] - 1, 0.045), tt); k += 1; tt += 0.55
    tt = t_mid
    while tt < END - 0.8: add(sfx, heart(), tt, 0.6 + 0.4 * (tt - t_mid) / (END - t_mid)); tt += max(0.45, 0.95 - 0.5 * (tt - t_mid) / (END - t_mid))
    for i, (t, sp) in enumerate(SHOTS):
        if i == 0: continue
        add(sfx, whoosh(0.28, 0.1), t - 0.12)
        if sp.get('hit'): add(music, hit(0.85), t); add(sfx, boom(0.9), t, 0.8); add(sfx, glass(1.2, 120, 0.25), t)
        if sp.get('siren'): add(sfx, alarm(1.6, 0.08), t)
    add(music, riser(1.6, 120, 4200, 0.2), t_last - 1.5); add(music, hit(0.75), t_last)
else:
    D = [[33, 40, 45, 48], [29, 36, 41, 45], [31, 38, 43, 47], [28, 35, 40, 44]]
    add(music, hit(0.55), 0.0); add(sfx, whoosh(0.5, 0.3), 0.0); add(sfx, whoosh(0.5, 0.22)[::-1].copy(), END - 0.55)
    add(music, pad([45, 52, 57, 60], t_mid + 0.5, 900, 0.11), 0.0)
    add(music, pad([41, 48, 53, 57], t_rev - t_mid + 0.5, 700, 0.12), t_mid)
    add(music, pad([40, 47, 52, 56], END - t_rev, 1100, 0.12), t_rev)
    pulse(0.3, t_mid, 108, 33, D, 0.05)
    pulse(t_mid, t_rev, 112, 33, D, 0.055)
    pulse(t_rev + 0.8, t_last - 0.2, 118, 33, D, 0.065)
    for k in range(8): add(music, piano([69, 72, 76, 72, 69, 64, 67, 69][k], 2.2, 0.045), 0.5 + k * 0.75)
    for i, (t, sp) in enumerate(SHOTS):
        if i == 0: continue
        add(sfx, whoosh(0.28, 0.12), t - 0.12)
        if sp.get('slam'): add(sfx, pop(0.28), t + 0.05)
        if sp.get('hit'): add(music, hit(0.75), t); add(sfx, boom(0.9), t, 0.8); add(sfx, sub(30, 1.8, 0.5, 0.02, 1.4), t, 0.5)
        if sp.get('set') == 'town' and sp.get('cam') in ('aerial', 'wide'): add(amb, city(max(0.5, SHOTS[i + 1][0] - t if i + 1 < len(SHOTS) else END - t), 0.06), t)
    add(music, riser(1.6, 120, 4200, 0.2), t_last - 1.5)
    add(music, hit(0.7), t_last); add(sfx, boom(0.8), t_last, 0.7)


# ---------------- voice + ducking
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', EP + '/voice.mp3', '-ar', str(SR), '-ac', '1', EP + '/voice.wav'], check=True)
sr, v = wavfile.read(EP + '/voice.wav'); v = v.astype(np.float64) / 32768
voice = np.zeros(N); voice[:min(N, len(v))] = v[:N]
e = np.abs(voice); k = int(0.06 * SR); e = np.convolve(e, np.ones(k) / k, mode='same'); e = np.minimum(1, e / (np.percentile(e[e > 1e-4], 70) + 1e-9))
duck = 1 - 0.5 * e
db = lambda x: 10 ** (x / 20)
mix = voice * 1.0 + music * duck * db(-13) + amb * duck * db(-10) + sfx * (1 - 0.3 * e) * db(-8)
mix = mix[: int(END * SR)]
# loop: the hook boom attack starts at 0 exactly; tiny fade-in avoids a click
mix[:96] *= np.linspace(0, 1, 96)
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.95
wavfile.write(EP + '/mix_raw.wav', SR, (mix * 32767).astype(np.int16))
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', EP + '/mix_raw.wav', '-af', 'acompressor=threshold=-20dB:ratio=3:attack=4:release=90,loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '48000', EP + '/mix.wav'], check=True)
print('mix ok', round(END, 2))
