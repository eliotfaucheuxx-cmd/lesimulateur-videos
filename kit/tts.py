import asyncio, json, os, sys, ssl
import certifi; certifi.where = lambda: '/root/.ccr/ca-bundle.crt'  # proxy CA (never disable TLS checks)
import edge_tts, edge_tts.communicate as _ec
_ec.ssl_ctx = ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
src, outdir = sys.argv[1], sys.argv[2]
VOICE = sys.argv[3] if len(sys.argv) > 3 else 'fr-BE-GerardNeural'
RATE = sys.argv[4] if len(sys.argv) > 4 else '+20%'
text = ' '.join(open(src, encoding='utf-8').read().split())
async def main():
    c = edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary', proxy=os.environ.get('HTTPS_PROXY'))
    words = []
    with open(f'{outdir}/voice.mp3', 'wb') as f:
        async for ch in c.stream():
            if ch['type'] == 'audio': f.write(ch['data'])
            elif ch['type'] == 'WordBoundary':
                words.append({'w': ch['text'], 't0': ch['offset'] / 1e7, 't1': (ch['offset'] + ch['duration']) / 1e7})
    json.dump(words, open(f'{outdir}/words.json', 'w'), ensure_ascii=False, indent=0)
    print(len(words), 'words', round(words[-1]['t1'], 2), 's')
asyncio.run(main())
