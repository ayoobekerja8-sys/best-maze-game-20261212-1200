// NEON CIRCUIT — hand-in program
// The game is under game/ (static files, no build step, no network).
// This script packages it: copies game/ and screenshots/ to the output directory
// and writes dossier.json using the vendored make.fun library.
// The grader runs this in a container with a writable /output; locally use MAKEFUN_OUTPUT_DIR.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function copyTree(from: string, to: string) {
  if (!existsSync(from)) return;
  cpSync(from, to, { recursive: true });
}

function isDirectory(path: string): boolean {
  try { return lstatSync(path).isDirectory(); } catch { return false; }
}

function listDir(path: string) {
  try { return readdirSync(path, { withFileTypes: true }); } catch { return []; }
}

function scanGame(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const root = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!existsSync(root)) {
    problems.push('dossier: game/ is missing (it holds the static page and its modules)');
  } else {
    let entries = 0, bytes = 0, long = 0;
    const stack = [''];
    while (stack.length) {
      const rel = stack.pop()!;
      const here = rel === '' ? join(dir, 'game') : join(dir, 'game', rel);
      for (const e of readdirSync(here, { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) long++;
        const st = lstatSync(join(dir, 'game', path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) bytes += st.size;
        else problems.push(`dossier: game/${path} is a link or special file (game/ holds plain files and directories)`);
      }
    }
    if (long) problems.push(`dossier cap: ${long} path(s) under game/ longer than ${NUMBER.format(maxPath)} bytes`);
    if (entries > 993) problems.push(`dossier cap: game/ has ${entries} entries (max 993)`);
    if (bytes > 50_331_648) problems.push(`dossier cap: game/ totals ${bytes} bytes (max 48 MiB)`);
    const idx = join(dir, 'game', 'index.html');
    if (!existsSync(idx)) problems.push('dossier: game/index.html is missing');
    else if (lstatSync(idx).isDirectory()) problems.push('dossier: game/index.html is a directory');
    else if (lstatSync(idx).size > 1_048_576) problems.push(`dossier cap: game/index.html is ${lstatSync(idx).size} bytes (max 1 MiB)`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing (it holds the 3 renders, the first by name the cover)');
  } else {
    const names = readdirSync(shotsDir)
      .filter(e => e.isFile() && !e.name.startsWith('.'))
      .map(e => e.name).sort();
    if (names.length < 3) problems.push(`dossier: screenshots/ holds ${names.length} image(s); an entry hands in 3`);
    if (names.length > 4) problems.push(`dossier cap: screenshots/ holds ${names.length} files (max 4)`);
    const PNG = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name))
        problems.push(`dossier: screenshots/${name} has invalid name`);
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > 262144) problems.push(`dossier cap: screenshots/${name} is ${size} bytes (max 256 KiB)`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const isPng = head.equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
      const isJpg = head[0]===0xff && head[1]===0xd8 && head[2]===0xff;
      if (!isPng && !isJpg) problems.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return problems;
}

function main() {
  console.log('NEON CIRCUIT — packaging entry...');
  mkdirSync(OUT, { recursive: true });
  copyTree(join(HERE, 'game'), join(OUT, 'game'));
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  copyTree(join(HERE, 'screenshots'), join(OUT, 'screenshots'));
  console.log('Copied game/ and screenshots/ to output');

  try {
    writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50_331_648,
      game_path_max_bytes: 1000,
    }));
    console.log('dossier.json written successfully');
  } catch (e) {
    if (!(e instanceof DossierError)) throw e;
    const problems = scanGame(OUT, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50_331_648,
      game_path_max_bytes: 1000,
    });
    console.error('main.ts: dossier.json not written:', e.message);
    if (problems.length) console.error(problems.map(p => '  ' + p).join('\n'));
    process.exitCode = 1;
  }
}

main();
