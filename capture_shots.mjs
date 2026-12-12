import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const executablePath = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('bad request'); return; }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(root, normalize(pathname)));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end('forbidden'); return; }
  let size;
  try { const st = statSync(file); if (!st.isFile()) throw new Error('not a file'); size = st.size; } catch { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});

server.listen(8080, '127.0.0.1', async () => {
  console.log('Server running on http://localhost:8080');
  
  const browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  
  page.on('console', msg => console.log(`BROWSER: ${msg.text()}`));
  page.on('pageerror', err => console.error(`PAGE ERROR: ${err.message}`));
  
  const shots = [
    { name: '1-start.jpg', url: 'http://localhost:8080/?shot=start&seed=9' },
    { name: '2-play.jpg', url: 'http://localhost:8080/?shot=play&seed=9' },
    { name: '3-end.jpg', url: 'http://localhost:8080/?shot=end&seed=9' },
  ];
  
  for (const shot of shots) {
    console.log(`Capturing ${shot.name}...`);
    await page.goto(shot.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    try {
      await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    } catch (e) {
      console.error(`Timeout waiting for ${shot.name}:`, e.message);
      const ready = await page.evaluate(() => window.__shotReady);
      console.log(`__shotReady value:`, ready);
      const neon = await page.evaluate(() => window.__neonCircuit);
      console.log('__neonCircuit:', neon);
    }
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 85 });
    console.log(`Saved ${shot.name}`);
  }
  
  await browser.close();
  server.close();
  console.log('All screenshots captured');
  process.exit(0);
});
