import json, re
import sys
EP = sys.argv[1]
W = json.load(open(EP + '/words.json'))
CFG = json.load(open(EP + '/subs_cfg.json')) if __import__('os').path.exists(EP + '/subs_cfg.json') else {}
words = [dict(w) for w in W]
# merge number words into digits for display
def merge(seq, label):
    global words
    n = len(seq)
    out = []; i = 0
    while i < len(words):
        if [w['w'].lower() for w in words[i:i + n]] == seq:
            out.append({'w': label, 't0': words[i]['t0'], 't1': words[i + n - 1]['t1'], 'hl': True}); i += n
        else:
            out.append(words[i]); i += 1
    words = out
for seq, lab in CFG.get('merge', []): merge(seq, lab)
HL = set(CFG.get('hl', []))
import os as _os
if _os.path.exists(EP + '/hl.json'): HL |= set(json.load(open(EP + '/hl.json')))
for w in words:
    if w['w'].lower().strip('.,') in HL: w['hl'] = True

SMALL = {'à', 'a', 'de', 'la', 'le', 'les', 'du', 'des', 'et', 'on', 'ou', 'un', 'une', 'ta', 'tu', 'si', "c'est", "qu'à", 'en', 'pour', 'pas', 'au', 'est-ce', 'dans', 'vous', 'new'}
MAXW = CFG.get('maxw', 2); MAXC = CFG.get('maxc', 17)
chunks = []; cur = []
for i, w in enumerate(words):
    if cur and len(' '.join(x['w'] for x in cur) + ' ' + w['w']) > MAXC:
        chunks.append(cur); cur = []
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    txt = ' '.join(x['w'] for x in cur)
    gap = (nxt['t0'] - w['t1']) if nxt else 9
    small = w['w'].lower() in SMALL
    if nxt is None or gap > 0.18 or (not small and (len(cur) >= MAXW or len(txt) >= 9)) or len(txt) >= MAXC - 3:
        chunks.append(cur); cur = []

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'

head = ("""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: W,{FONT},{FS},&H00FFFFFF,&H00FFFFFF,&H000F0B0B,&H78000000,{BOLD},0,0,0,100,100,{SP},0,1,{OL},{SH},2,50,50,{MV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""").replace("{FS}", str(CFG.get("fs", 92))).replace("{OL}", str(CFG.get("ol", 8))).replace("{MV}", str(CFG.get("mv", 560))).replace("{FONT}", CFG.get("font", "Poppins")).replace("{BOLD}", str(CFG.get("bold", 1))).replace("{SP}", str(CFG.get("sp", 0))).replace("{SH}", str(CFG.get("sh", 3)))
lines = []
UP = CFG.get('upper', False); KAR = CFG.get('karaoke', False)
HL = '{\\c&H0AD6FF&}'  # #FFD60A in ASS BGR
cap = lambda x: x.upper() if UP else x
for k, c in enumerate(chunks):
    t0 = c[0]['t0']
    t1 = chunks[k + 1][0]['t0'] if k + 1 < len(chunks) else c[-1]['t1'] + 0.3
    t1 = min(t1, c[-1]['t1'] + 0.35)
    if KAR:
        # one event per spoken word: the active word is yellow and a bit bigger; the chunk pops in on its first word
        for j, w in enumerate(c):
            a = w['t0'] if j else t0; b = c[j + 1]['t0'] if j + 1 < len(c) else t1
            parts = [(HL + '{\\fscx108\\fscy108}' + cap(x['w']) + '{\\fscx100\\fscy100\\c&HFFFFFF&}') if i == j else cap(x['w']) for i, x in enumerate(c)]
            pre = '{\\fscx80\\fscy80\\t(0,90,\\fscx100\\fscy100)}' if j == 0 else ''
            lines.append(f'Dialogue: 0,{ts(a)},{ts(b)},W,,0,0,0,,{pre}' + ' '.join(parts))
        continue
    parts = []
    for w in c:
        if w.get('hl'): parts.append('{\\c&H3FD3FF&}' + cap(w['w']) + '{\\c&HFFFFFF&}')
        else: parts.append(cap(w['w']))
    # pop-in: scale 80->100 over 80 ms
    text = '{\\fscx82\\fscy82\\t(0,80,\\fscx100\\fscy100)}' + ' '.join(parts)
    lines.append(f'Dialogue: 0,{ts(t0)},{ts(t1)},W,,0,0,0,,{text}')
open(EP + '/subs.ass', 'w').write(head + '\n'.join(lines) + '\n')
print(len(chunks), 'chunks'); print([' '.join(x['w'] for x in c) for c in chunks][:40])
