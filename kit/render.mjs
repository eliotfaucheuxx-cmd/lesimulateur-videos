// Renderer: headless Chrome (SwiftShader), files served from disk via request interception (no http server).
// usage: EP=p01 node render.mjs <outDir> <frames: all | range:a-b | a,b,c | meta> [scale=1]
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const [,, outDir, frames = 'all', scale = '1'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const W = Math.round(1080 * +scale), H = Math.round(1920 * +scale);
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${W},${H}`] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.setRequestInterception(true);
page.on('request', req => {
  const u = new URL(req.url());
  if (u.hostname !== 'local') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  try {
    const body = fs.readFileSync(p);
    req.respond({ status: 200, contentType: MIME[path.extname(p)] || 'application/octet-stream', body });
  } catch (e) { console.log('404', p); req.respond({ status: 404, body: 'nf' }); }
});
page.on('console', m => console.log('PAGE', m.type(), m.text()));
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://local/engine/index.html?ep=${process.env.EP}&scale=${scale}${process.env.NOHUD ? '&nohud=1' : ''}${process.env.DBG ? '&dbg=1' : ''}${process.env.HIDE ? '&hide=' + process.env.HIDE : ''}`);
await page.waitForFunction('window.READY === true || window.FAILED', { timeout: 300000 });
if (await page.evaluate('window.FAILED')) { console.log('init failed'); await browser.close(); process.exit(1); }
const total = await page.evaluate('window.TOTAL_FRAMES');
if (frames === 'meta') {
  fs.writeFileSync(`${process.env.EP}/meta.json`, JSON.stringify(await page.evaluate('window.EP_META'), null, 1));
  console.log('meta written'); await browser.close(); process.exit(0);
}
let list;
if (frames === 'all') list = [...Array(total).keys()];
else if (frames.startsWith('range:')) { const [a, b] = frames.slice(6).split('-').map(Number); list = []; for (let i = a; i < Math.min(b, total); i++) list.push(i); }
else if (frames.startsWith('times:')) list = frames.slice(6).split(',').map(s => Math.round(+s * 30));
else list = frames.split(',').map(Number);
const t0 = Date.now(); let n = 0;
for (const f of list) {
  const fn = `${outDir}/f_${String(f).padStart(5, '0')}.jpg`;
  if (process.env.SKIP_EXISTING && fs.existsSync(fn)) continue;
  const data = await page.evaluate((f) => window.renderFrame(f), f);
  fs.writeFileSync(fn, Buffer.from(data.split(',')[1], 'base64'));
  n++;
  if (list.length > 20 && n % 30 === 0) console.log('frame', f, '/', total, ((Date.now() - t0) / 1000).toFixed(0) + 's', ((Date.now() - t0) / 1000 / n).toFixed(2) + 's/f');
}
console.log('done', n, 'frames in', ((Date.now() - t0) / 1000).toFixed(1), 's; total', total);
await browser.close();
