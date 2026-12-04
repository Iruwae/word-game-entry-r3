// main.js — boot: verify the climbs, build the game, draw the screen.
//
// The game re-verifies every climb at load (game.js drops any that fail,
// fail-soft) and then shows the how-to screen — unless ?shot= names a
// screenshot state, in which case shots.js sets that state instead.
// Nothing here loops or waits: the page is fully drawn by the time this
// module finishes, so a headless screenshot sees the finished screen.
import { createGame } from "./game.js";
import { bindKeyboard } from "./input.js";
import { bindClicks, render } from "./render.js";
import { applyShot } from "./shots.js";
import { TOWERS } from "./towers.js";

const game = createGame(TOWERS);

if (game.state.broken.length > 0) {
  console.warn(
    `CODE TOWER: ${game.state.broken.length} climb(s) failed verification and were hidden:`,
    game.state.broken.map((b) => `${b.tower.start}>${b.tower.target}: ${b.reason}`).join("; "),
  );
}

bindClicks(game);
bindKeyboard(game);
applyShot(game);
render(game);
