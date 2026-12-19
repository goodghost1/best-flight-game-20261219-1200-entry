// FOLDLINE POST entrypoint: a giant paper plane folds its wings into three
// shapes (dart, glider, loop), rides five visible wind currents over rice
// terraces and coast, threads 45 target rings, delivers 30 letters across
// three courses and lands on a lit strip before dusk, combo x5, 9 stamps.
// This program hands the static game in: it copies game/ and screenshots/
// beside this file into the output directory and writes dossier.json with
// the kit library, under the scorer's own caps. Node 22, stdlib only.
// Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function treeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files++;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const game = treeStats(join(out, 'game'));
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  console.log(
    'foldline-post: game ' + game.files + ' files, ' + game.bytes + ' bytes; '
    + shots.length + ' screenshots (' + shots.sort().join(', ') + '); '
    + 'dossier ' + Buffer.byteLength(dossier) + ' bytes',
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error('foldline-post dossier refused: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
