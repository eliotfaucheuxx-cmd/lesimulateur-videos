#!/bin/bash
# Gabarit « Dans cette ville » — usage : ./make.sh pNN sheet   (voix + planche 1 image par plan)
#                                        ./make.sh pNN full    (rendu complet + son + sous-titres + encodage + contrôles)
set -e; EP=$1; MODE=${2:-sheet}; cd "$(dirname "$0")"
[ -f $EP/episode.js ] || echo "export * from '../engine/story.js';" > $EP/episode.js
if [ ! -f $EP/words.json ] || [ $EP/script.txt -nt $EP/words.json ]; then python3 tts.py $EP/script.txt $EP $(python3 -c "import json;d=json.load(open('$EP/spec.json'));print(d.get('voice','fr-BE-GerardNeural'),d.get('rate','+25%'))") | tail -1; fi
EP=$EP node render.mjs $EP/x meta 1 2>&1 | grep -E "INIT ERR|PAGEERR|init failed|meta written" || true
python3 - "$EP" <<'PY'
import json,sys; ep=sys.argv[1]; m=json.load(open(ep+'/meta.json')); e=m['K']['end']; s=m['shots']
print(f"durée {e:.2f} s, {len(s)} plans, plan moyen {e/len(s):.2f} s" + ("" if 61<=e<=66 else "  ⚠ HORS 61–66 s : allonger/raccourcir le script"))
T=[float(x[0]) for x in s]+[e]
long=[f"{T[i]:.2f}-{T[i+1]:.2f} ({x[1]}/{x[2]})" for i,x in enumerate(s) if T[i+1]-T[i]>3.2]
if long: print("plans > 3,2 s :", ", ".join(long))
PY
if [ "$MODE" = sheet ]; then
  F=$(python3 -c "import json;m=json.load(open('$EP/meta.json'));s=[float(x[0]) for x in m['shots']]+[m['K']['end']];print(','.join(str(int((s[i]+s[i+1])/2*30)) for i in range(len(s)-1)))")
  rm -rf $EP/sh; EP=$EP node render.mjs $EP/sh $F 0.4 2>&1 | grep -E "ERR|failed|Error| at " | head -5 || true
  python3 sheet.py $EP/sh $EP/sheet.jpg 6 && echo "planche : $EP/sheet.jpg"; exit 0; fi
N=$(python3 -c "import json,math;print(math.ceil(json.load(open('$EP/meta.json'))['K']['end']*30))"); H=$((N/2))
(SKIP_EXISTING=1 EP=$EP node render.mjs $EP/full range:0-$H 1 > /tmp/$EP.r1 2>&1 &); (SKIP_EXISTING=1 EP=$EP node render.mjs $EP/full range:$H-$N 1 > /tmp/$EP.r2 2>&1 &)
sleep 20; while pgrep -f "render.mjs $EP/full" >/dev/null; do sleep 30; done
rm -f $EP/full/f_00NaN.jpg
M=$(python3 -c "import os;s=set(os.listdir('$EP/full'));print(' '.join(str(i) for i in range($N) if 'f_%05d.jpg'%i not in s))")
if [ -n "$M" ]; then EP=$EP node render.mjs $EP/full $(echo $M | tr ' ' ',') 1 >/dev/null 2>&1; rm -f $EP/full/f_00NaN.jpg; fi
python3 story_audio.py $EP | tail -1; python3 subs.py $EP > /dev/null
ffmpeg -y -loglevel error -framerate 30 -i $EP/full/f_%05d.jpg -i $EP/mix.wav -vf "ass=$EP/subs.ass:fontsdir=fonts" -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart $EP/final.mp4
echo "vidéo : $EP/final.mp4 $(du -m $EP/final.mp4 | cut -f1) Mo"; python3 dbg/hook.py $EP
