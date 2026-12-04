[![CODE TOWER](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Iruwae/word-game-entry-r3/rank.svg)](https://make.fun)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Iruwae/word-game-entry-r3/reward.svg)](https://make.fun)

# CODE TOWER — climb the ladder, crack the secret code

A word ladder with a twist: **every climb hides a secret code word.**

Climb from the start word at the bottom of the tower to the target word at
the top, changing exactly **one letter** per rung. Every letter you change
fills the next slot of the **SECRET CODE** — a brass plate above the tower,
visible from the first screen. Reach the summit and the code cracks open:
every code is a real English word, spelled by your own climb.

## How to play

- **Type** a real word that differs from your current rung by exactly one
  letter, then press **Enter** to climb. The changed letter glows gold and
  fills the next code slot.
- **Invalid word** (not in the dictionary, or more than one letter
  changed) — a shake, a plain message, +1 mistake. **3 mistakes** ends the
  climb, with a retry offer.
- **H** — hint. It follows the tower's own code path while you are still
  on it, so a player who takes hints always cracks the code; otherwise it
  is one BFS step toward the target.
- **U** — undo the last rung. **Esc** — back to the tower map.

## Scoring

Par for each tower is the shortest path from start to target, computed by
breadth-first search over the bundled dictionary at runtime. Finish in
**par moves: 3 stars. Par + 1: 2 stars. More: 1 star.** Stars are saved in
your browser; the map shows totals and every cracked code.

## The towers

**40 towers, 3 lengths, par + stars** — 16 four-letter, 16 five-letter,
8 six-letter climbs. Every climb was verified at build time (BFS par
recomputed from scratch, every rung one letter apart, changed letters
spelling a real dictionary word of length par) and the game re-verifies
every climb at load — a broken climb is hidden, never shown broken.

## The look (r3)

The tower is a 3D column: letter tiles are raised blocks with a visible
side face and drop shadow, rungs recede toward the summit on a CSS
perspective, the code sits on a brass plate, and deep slate-teal panels
carry the tower and the side rails across the full frame. One accent per
length — teal for 4 letters, amber for 5, plum for 6 — with gold reserved
for the code. Pure CSS 3D styling: no engine, no vendor 3D library.

## Play it

Open `game/index.html` in a browser, or serve the `game/` folder with any
static server. No build step, no network, no dependencies.
