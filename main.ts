// TARKAM SENJA: Kampung Cup — entry hand-in for best-soccer-game-20261207-1600.
// Node 22, standard library only. Copies game/ and screenshots/ from beside this
// file into the output directory and writes dossier.json there with the kit's
// buildDossier (vendor/makefun-game.ts, copied unchanged from the kit).
// No network, no wall clock, no unseeded randomness: two runs over the same
// repository write byte-identical output.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Gate caps from the competition kit (gate.json): source text at most 160 KiB,
// at most 4 screenshots of at most 256 KiB each, game/ at most 993 entries and
// 48 MiB, every game path at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
// Clear previous copies first so a re-run over the same output directory
// cannot keep stale files: two runs must write byte-identical output.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
