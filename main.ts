import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// Entrypoint: copies game/ and screenshots/ into the output directory and
// writes the dossier there. The output directory itself is never removed,
// renamed, recreated or chmodded: the grader owns that directory and only
// its contents may be cleared.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const gameIndex = path.join(repoRoot, "game", "index.html");
if (!existsSync(gameIndex)) {
  throw new Error(`missing game entry point: ${gameIndex}`);
}
const screenshotsDir = path.join(repoRoot, "screenshots");
if (!existsSync(screenshotsDir)) {
  throw new Error(`missing screenshots directory: ${screenshotsDir}`);
}

// Clear only the entries inside the output directory, never the directory
// itself: list what is inside it and remove each entry in place.
const outputEntries = readdirSync(outputDir);
for (const entry of outputEntries) {
  rmSync(path.join(outputDir, entry), { recursive: true, force: true });
}

cpSync(path.join(repoRoot, "game"), path.join(outputDir, "game"), {
  recursive: true,
});
cpSync(screenshotsDir, path.join(outputDir, "screenshots"), {
  recursive: true,
});

const dossier = await buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(path.join(outputDir, "dossier.json"), dossier);
console.log(
  `Wrote game/, screenshots/ and dossier.json (${Buffer.byteLength(dossier, "utf8")} bytes) to ${outputDir}`
);
