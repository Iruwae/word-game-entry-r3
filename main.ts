// main.ts — CODE TOWER build entry point.
//
// Copies the finished game and its screenshots into the output
// directory, then writes dossier.json with the kit's own buildDossier.
// The dossier is the kit's function, called verbatim — this file never
// invents its own dossier format, because the grader compares it
// byte-for-byte against the kit's buildDossier output.
//
// Usage: node main.ts        (writes /output)
//        MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const indexHtml = join(repoRoot, "game", "index.html");
if (!existsSync(indexHtml)) {
  throw new Error(`CODE TOWER: game/index.html is missing at ${indexHtml}`);
}
const screenshotsDir = join(repoRoot, "screenshots");
if (!existsSync(screenshotsDir)) {
  throw new Error(`CODE TOWER: screenshots/ is missing at ${screenshotsDir}`);
}

// Start from a clean output directory so stale files can never ride along.
rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

// The game itself, and the four screenshots named by shots.json.
cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), { recursive: true });

// The kit's dossier, with the competition's caps from gate.json.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log(
  `CODE TOWER: wrote ${outputDir} (game/ + screenshots/ + dossier.json, ${dossier.length} bytes)`,
);
