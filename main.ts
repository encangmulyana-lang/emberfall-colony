// main.ts — Emberfall Colony's hand-in program (Node 22, standard library
// only). It copies game/ and screenshots/ from beside this file to /output
// and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, lstatSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  const gameFiles = countFiles(join(out, 'game'));
  // The dossier itself is capped at 1.5 MiB by the scorer; say its size out
  // loud so a local run shows how close the entry sits to that cap.
  console.log(`Emberfall Colony handed in: ${gameFiles} game files, ${shots.length} screenshots, dossier ${Buffer.byteLength(dossier)} bytes.`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error(checkEntry(out, caps));
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Count plain files under a directory, recursively.
function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
    else if (entry.isFile()) n++;
  }
  return n;
}

// A plain-English pre-flight over the hand-in: every rule the entry would
// break, one line each, so a local run shows the problem before the grader.
function checkEntry(outDir: string, caps: DossierCaps): string {
  const found: string[] = [];
  const gameDir = join(outDir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    found.push('dossier: game/index.html is missing (the page a browser opens)');
  }
  const gameBytes = treeBytes(gameDir);
  if (gameBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/ is ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  }
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (it holds your screenshots)');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: bad name (letters, digits and . _ -, 1 to 128 characters)`);
      }
    }
  }
  return found.length === 0
    ? 'main.ts: buildDossier refused, but the pre-flight found nothing to name.'
    : ['main.ts: pre-flight findings:', ...found.map((line) => `  ${line}`)].join('\n');
}

function treeBytes(dir: string): number {
  let total = 0;
  if (!existsSync(dir)) return total;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) total += treeBytes(join(dir, entry.name));
    else if (entry.isFile()) total += lstatSync(join(dir, entry.name)).size;
  }
  return total;
}
