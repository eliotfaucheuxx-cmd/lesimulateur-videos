# Contrôle « 3 premières secondes » + boucle, sur la vidéo finale (règles de rétention v3, RUNBOOK §0).
# usage : python3 dbg/hook.py pNN            (lit pNN/final.mp4 et pNN/words.json)
# Échec = code de sortie 1 → on corrige avant de déposer.
import json, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

EP = sys.argv[1]; MP4 = f'{EP}/final.mp4'

def frame(t):
    pos = ['-sseof', '-0.15'] if t < 0 else ['-ss', f'{t:.3f}']   # t < 0 : dernière image
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', *pos, '-i', MP4, '-frames:v', '1',
                          '-vf', 'scale=180:320,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(320, 180)
    # flou fort : le tremblé « handheld » ne compte presque pas, un vrai mouvement (zoom, travelling) oui
    return np.asarray(Image.fromarray(a).filter(ImageFilter.GaussianBlur(6)), np.float32)

dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', MP4],
                           capture_output=True, text=True).stdout)
W = json.load(open(f'{EP}/words.json'))
onset = W[0]['t0']
first5 = ' '.join(w['w'] for w in W if w['t0'] < 3.0)
has_num = any(ch.isdigit() for ch in first5) or any(k in first5.lower() for k in
              ['interdit', 'disparai', 'euro', 'mille', 'cent', 'million', 'milliard', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'vingt', 'kilo', 'mètre', 'tonne'])
f0, f1 = frame(0.0), frame(0.9)
# mouvement mesuré sous les sous-titres (y > 1450 px) pour ne pas compter le texte qui change
motion = float(np.mean(np.abs(f1[242:] - f0[242:])))
seam = float(np.mean(np.abs(frame(-1) - f0)))

checks = [
    ('durée 61–66 s', 61.0 <= dur <= 66.0, f'{dur:.2f} s'),
    ('voix avant 0,5 s', onset <= 0.5, f'{onset:.2f} s'),
    ('mouvement dans la 1re seconde', motion >= 5.0, f'diff floutée 0→0,9 s = {motion:.1f} (≥ 5 ; p03-p04 sans punch ≈ 3, avec ≈ 8)'),
    ('chiffre ou enjeu concret dans les 3 premières secondes (voix)', has_num, f'« {first5} »'),
    ('boucle : dernière image ≈ première', seam <= 6.0, f'diff floutée = {seam:.1f} (≤ 6)'),
]
bad = 0
for name, ok, info in checks:
    print(('OK  ' if ok else 'ÉCHEC ') + name + ' — ' + info); bad += (not ok)
sys.exit(1 if bad else 0)
