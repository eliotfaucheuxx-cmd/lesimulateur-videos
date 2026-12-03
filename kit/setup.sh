#!/bin/bash
# Installation en session neuve (silencieuse) : bash kit/setup.sh
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm i --silent --no-audit --no-fund three@0.170.0 puppeteer-core >/dev/null 2>&1
python3 -c "import edge_tts, scipy, PIL" 2>/dev/null || pip install -q edge-tts numpy scipy pillow --break-system-packages >/dev/null 2>&1
command -v google-chrome >/dev/null && command -v ffmpeg >/dev/null && echo "setup ok" || echo "⚠ chrome ou ffmpeg manquant"
