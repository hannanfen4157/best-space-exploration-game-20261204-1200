// Starlight Charter's hand-in program (Node 22, standard library only): the game is this
// directory's game/ folder, plain static files a desktop browser loads offline, and this
// program hands it in. It copies game/ and screenshots/ from beside this file to /output
// and writes /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB, at most 993 entries
// and 48 MiB under game/, and a dossier text of at most 160 KiB.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  const gameBytes = walkBytes(join(out, 'game'));
  const dossierBytes = statSync(dossierPath).size;
  console.log(`dossier written: ${shots.length} screenshots, game/ ${gameBytes} bytes, dossier.json ${dossierBytes} bytes`);
  if (dossierBytes > 1572864) {
    console.error('main.ts: dossier.json is over the 1.5 MiB cap; the gate will refuse this entry.');
    process.exitCode = 1;
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:');
    console.error(`  ${err.message}`);
    console.error('  Check screenshots/ (3-4 images, each under 256 KiB) and game/ (under 993 files, 48 MiB).');
    process.exitCode = 1;
  } else {
    throw err;
  }
}

/** The total bytes of every regular file under a directory, walked by hand. */
function walkBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) total += walkBytes(path);
    else if (entry.isFile()) total += statSync(path).size;
  }
  return total;
}
