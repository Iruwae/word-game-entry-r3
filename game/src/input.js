// input.js — keyboard and on-screen keys.
//
// Physical keyboard: letters type the next rung, Enter climbs,
// Backspace erases, H asks for a hint, U undoes the last rung. On the
// how-to screen Enter starts the first climb; on the win and fail
// screens Enter moves on (next tower / retry). Escape goes back to the
// map from play. The on-screen keyboard is rendered by render.js and
// handled by its delegated click listener; this file only owns the
// physical keys. After every key the game re-renders.
import { render } from "./render.js";

export function bindKeyboard(game) {
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const screen = game.state.screen;
    const key = event.key;
    if (key === "Escape") {
      if (screen === "play") {
        game.toMap();
        render(game);
      }
      return;
    }
    if (screen === "howto") {
      if (key === "Enter") {
        game.startFirstOfLength(4);
        render(game);
      }
      return;
    }
    if (screen === "map") {
      if (key === "Enter") {
        game.startFirstOfLength(4);
        render(game);
      }
      return;
    }
    if (screen === "win") {
      if (key === "Enter") {
        game.nextTower();
        render(game);
      }
      return;
    }
    if (screen === "fail") {
      if (key === "Enter") {
        game.retry();
        render(game);
      }
      return;
    }
    if (screen !== "play") return;
    if (key === "Enter") {
      game.submitDraft();
    } else if (key === "Backspace") {
      game.backspace();
    } else if (key === "h" || key === "H") {
      game.hint();
    } else if (key === "u" || key === "U") {
      game.undo();
    } else if (/^[a-zA-Z]$/.test(key)) {
      game.typeLetter(key.toLowerCase());
    } else {
      return;
    }
    render(game);
  });
}
