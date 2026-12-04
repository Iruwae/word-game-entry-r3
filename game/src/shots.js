// shots.js — deterministic states for screenshots.
//
// The screenshot shell never fires requestAnimationFrame, so every shot
// is a plain state, set synchronously at boot from the ?shot= query:
//   ?shot=play   mid-climb on a 5-letter tower, code half-filled
//   ?shot=howto  the how-to screen
//   ?shot=map    the tower map, a few towers already starred
//   ?shot=win    a finished climb, code cracked, stars shown
// No shot reads the clock or the network; the same query always draws
// the same screen. Real play never passes ?shot=, so this file is inert
// for players.
import { changedLetter } from "./ladder.js";

export function applyShot(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get("shot");
  if (!shot) return false;

  const towers = game.state.towers;
  if (shot === "howto") {
    game.toHowto();
    return true;
  }
  if (shot === "map") {
    // A lived-in map: the first towers of each length already carry
    // stars, so the groups read as progress, not a blank grid.
    const stars = game.state.stars;
    const firstOf = (len) => towers.findIndex((t) => t.len === len);
    const give = (index, n) => {
      if (index >= 0) stars[`${towers[index].len}:${towers[index].start}>${towers[index].target}`] = n;
    };
    const i4 = firstOf(4);
    const i5 = firstOf(5);
    const i6 = firstOf(6);
    give(i4, 3);
    give(i4 + 1, 2);
    give(i4 + 2, 1);
    give(i5, 3);
    give(i5 + 1, 3);
    give(i5 + 2, 2);
    give(i6, 3);
    give(i6 + 1, 2);
    game.toMap();
    return true;
  }
  if (shot === "play") {
    // Mid-climb on the first 5-letter tower, two rungs up the code
    // path, with a third word half-typed — the cover: tower large and
    // central, code row half-filled in gold above it.
    const index = towers.findIndex((t) => t.len === 5);
    game.startTower(index === -1 ? 0 : index);
    const tower = game.state.tower;
    for (let step = 1; step <= 2; step++) {
      const next = tower.path[step];
      game.state.draft = next;
      game.submitDraft();
    }
    const third = tower.path[3];
    game.state.draft = third.slice(0, 2);
    const lastLetter = changedLetter(tower.path[1], tower.path[2]);
    game.state.feedback = `+1 rung — "${lastLetter.toUpperCase()}" fills the CODE. ${tower.par - 2} rungs to par.`;
    game.state.feedbackKind = "good";
    return true;
  }
  if (shot === "win") {
    // A perfect climb on the first 4-letter tower: every rung on the
    // code path, par moves, code cracked, 3 stars.
    const index = towers.findIndex((t) => t.len === 4);
    game.startTower(index === -1 ? 0 : index);
    const tower = game.state.tower;
    for (let step = 1; step < tower.path.length; step++) {
      game.state.draft = tower.path[step];
      game.submitDraft();
    }
    return true;
  }
  return false;
}
