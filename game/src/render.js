// render.js — draws the game state into the DOM.
//
// One full re-render per state change: the game is small and the screens
// are static between moves, so there is no animation loop and nothing
// depends on requestAnimationFrame (the screenshot shell never fires
// it). Every screen is built from the same pieces — letter tiles, the
// brass code plate, star rows — so the twist (the secret code) is visible
// on all four screenshots. Clicks are handled by one delegated listener
// on #app reading data-action attributes.
import { MAX_MISTAKES } from "./game.js";

const LEN_NAME = { 4: "4 LETTERS", 5: "5 LETTERS", 6: "6 LETTERS" };

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

// One letter tile. `gold` makes it a raised brass block; `ghost` makes it
// a dashed empty slot waiting for a letter.
function tile(letter, { gold = false, ghost = false, small = false } = {}) {
  const cls = ["tile"];
  if (gold) cls.push("tile-gold");
  if (ghost) cls.push("tile-ghost");
  if (small) cls.push("tile-small");
  return `<span class="${cls.join(" ")}">${esc(letter)}</span>`;
}

function wordTiles(word, { goldAt = new Set(), ghost = false, small = false } = {}) {
  return `<span class="word">${[...word]
    .map((ch, i) => tile(ch, { gold: goldAt.has(i), ghost, small }))
    .join("")}</span>`;
}

// The brass code plate: SECRET CODE label + one slot per code letter.
// Filled slots are gold; empty slots are dark and inset.
function codePlate(code, filled) {
  const slots = [...code]
    .map((ch, i) =>
      i < filled.length
        ? `<span class="code-slot code-slot-filled">${esc(filled[i])}</span>`
        : `<span class="code-slot code-slot-empty">_</span>`,
    )
    .join("");
  return `<div class="code-plate">
    <div class="code-label">SECRET CODE</div>
    <div class="code-slots">${slots}</div>
    <div class="code-progress">${filled.length} / ${code.length} letters cracked</div>
  </div>`;
}

function starsRow(n, total = 3) {
  return `<span class="stars" aria-label="${n} of ${total} stars">${"★".repeat(n)}${"☆".repeat(total - n)}</span>`;
}

function mistakeDots(mistakes) {
  let dots = "";
  for (let i = 0; i < MAX_MISTAKES; i++) {
    dots += `<span class="mistake-dot${i < mistakes ? " mistake-used" : ""}"></span>`;
  }
  return `<span class="mistake-dots">${dots}</span>`;
}

function feedbackLine(game) {
  const { feedback, feedbackKind } = game.state;
  if (!feedback) return `<div class="feedback"></div>`;
  return `<div class="feedback feedback-${feedbackKind}">${esc(feedback)}</div>`;
}

function keyboardHtml() {
  const rows = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    ["z", "x", "c", "v", "b", "n", "m"],
  ];
  const rowHtml = rows
    .map(
      (row, i) =>
        `<div class="kb-row">${row
          .map((k) => `<button class="kb-key" data-action="key" data-key="${k}">${k.toUpperCase()}</button>`)
          .join("")}${i === 2 ? `<button class="kb-key kb-wide" data-action="backspace">⌫</button>` : ""}</div>`,
    )
    .join("");
  return `<div class="keyboard">${rowHtml}
    <div class="kb-row kb-actions">
      <button class="kb-key kb-enter" data-action="submit">ENTER ⏎</button>
      <button class="kb-key" data-action="hint">HINT (H)</button>
      <button class="kb-key" data-action="undo">UNDO (U)</button>
      <button class="kb-key" data-action="map">MAP</button>
    </div>
  </div>`;
}

// --- screens ---------------------------------------------------------------

function howtoHtml(game) {
  const counts = [4, 5, 6].map((len) => ({
    len,
    count: game.towersByLength(len).length,
  }));
  const total = game.state.towers.length;
  // A real verified climb, shown as the demo: EAST -> VINE cracks VEIN.
  const demo = ["east", "vast", "vase", "vise", "vine"];
  const demoHtml = demo
    .map((w, i) => {
      const goldAt = new Set();
      if (i > 0) {
        for (let j = 0; j < w.length; j++) if (w[j] !== demo[i - 1][j]) goldAt.add(j);
      }
      return `<div class="demo-rung">${wordTiles(w, { goldAt, small: true })}</div>`;
    })
    .join(`<div class="demo-arrow">↓</div>`);
  return `<div class="screen howto">
    <div class="howto-hero">
      <h1 class="title">CODE TOWER</h1>
      <p class="subtitle">Climb the ladder, crack the secret code.</p>
    </div>
    <div class="howto-grid">
      <div class="howto-rules panel">
        <h2>The twist, in three lines</h2>
        <ol class="twist-list">
          <li><b>Change ONE letter</b> to climb one rung — EAST becomes VAST.</li>
          <li>Every letter you change <b>fills the SECRET CODE</b> above the tower.</li>
          <li>Reach the top and the code cracks open — <b>every code is a real word.</b></li>
        </ol>
        <h2>Controls</h2>
        <p class="controls">Type letters &middot; <b>Enter</b> to climb &middot; <b>Backspace</b> to erase<br>
        <b>H</b> hint (follows the code path) &middot; <b>U</b> undo<br>
        <b>3 mistakes</b> ends the climb — wrong word or more than one letter changed.</p>
        <p class="fact-line">${total} towers &middot; every par BFS-verified &middot; every code a real word</p>
      </div>
      <div class="howto-demo panel">
        <h2>Watch a code crack</h2>
        ${demoHtml}
        <div class="demo-code">${codePlate("VEIN", ["V", "E", "I", "N"])}</div>
        <p class="demo-caption">EAST &rarr; VINE in 4 moves (par 4) — the changed letters spell <b>VEIN</b>.</p>
      </div>
    </div>
    <div class="howto-start">
      <div class="length-choice">
        ${counts
          .map(
            (c) => `<button class="length-btn len-${c.len}" data-action="start-length" data-len="${c.len}">
              <span class="length-name">${LEN_NAME[c.len]}</span>
              <span class="length-count">${c.count} towers</span>
            </button>`,
          )
          .join("")}
      </div>
      <button class="start-btn" data-action="start">▶ START CLIMBING</button>
      <button class="ghost-btn" data-action="map">Tower map</button>
    </div>
  </div>`;
}

function mapHtml(game) {
  const { earned, possible } = game.totalStars();
  const cleared = game.state.towers.filter((t) => game.towerStars(t) > 0).length;
  const groups = [4, 5, 6]
    .map((len) => {
      const towers = game.towersByLength(len);
      const cards = towers
        .map((t) => {
          const index = game.state.towers.indexOf(t);
          const stars = game.towerStars(t);
          const codeShown =
            stars > 0
              ? `<span class="map-code map-code-cracked">${t.code.toUpperCase()}</span>`
              : `<span class="map-code">${"_ ".repeat(t.code.length).trim()}</span>`;
          return `<button class="tower-card len-${len}" data-action="start-tower" data-index="${index}">
            <span class="map-words">${t.start.toUpperCase()} &rarr; ${t.target.toUpperCase()}</span>
            <span class="map-par">PAR ${t.par}</span>
            ${codeShown}
            ${starsRow(stars)}
          </button>`;
        })
        .join("");
      return `<section class="map-group len-${len}">
        <h2><span class="map-group-dot"></span>${LEN_NAME[len]} <span class="map-group-count">${towers.length} towers</span></h2>
        <div class="map-cards">${cards}</div>
      </section>`;
    })
    .join("");
  return `<div class="screen map">
    <header class="topbar">
      <div class="brand">CODE TOWER</div>
      <div class="rule-strip">Pick a tower — every climb hides a real-word code.</div>
      <button class="ghost-btn" data-action="howto">How to play</button>
    </header>
    <div class="map-totals">
      <span class="map-total">★ <b>${earned} / ${possible}</b> stars</span>
      <span class="map-total"><b>${cleared} / ${game.state.towers.length}</b> towers cleared</span>
      <span class="map-total">Codes cracked: <b>${cleared}</b> — unplayed towers hide theirs as _ _ _ _</span>
    </div>
    <div class="map-groups">
      ${groups}
    </div>
  </div>`;
}

function playHtml(game) {
  const s = game.state;
  const tower = s.tower;
  const len = tower.len;
  const current = game.currentWord();
  const ladder = s.rungs;
  // Tower column, top to bottom: target cap, draft row, climbed rungs
  // (newest first), start at the bottom. Depth grows toward the top so
  // the summit reads farther away.
  const rows = [];
  const totalRows = ladder.length + 2; // target + draft + rungs
  const tileSize = totalRows <= 5 ? 44 : totalRows <= 7 ? 40 : 33;
  const depthOf = (rowFromTop) => totalRows - rowFromTop;
  rows.push(
    `<div class="rung rung-target" style="--d:${depthOf(0)}">
      <span class="rung-label">TARGET</span>${wordTiles(tower.target)}
      <span class="rung-label">PAR ${tower.par}</span>
    </div>`,
  );
  const draftShown = s.draft + "_".repeat(Math.max(0, len - s.draft.length));
  const draftTiles = [...draftShown]
    .map((ch, i) => tile(ch, { ghost: i >= s.draft.length }))
    .join("");
  rows.push(
    `<div class="rung rung-draft" style="--d:${depthOf(1)}">
      <span class="rung-label">YOUR NEXT RUNG</span><span class="word">${draftTiles}</span>
      <span class="rung-label"></span>
    </div>`,
  );
  const climbed = [...ladder].reverse();
  climbed.forEach((word, i) => {
    const isCurrent = word === current;
    const isStart = i === climbed.length - 1;
    const goldAt = new Set();
    if (i < climbed.length - 1) {
      const below = climbed[i + 1];
      for (let j = 0; j < word.length; j++) if (word[j] !== below[j]) goldAt.add(j);
    }
    rows.push(
      `<div class="rung${isCurrent ? " rung-current" : ""}" style="--d:${depthOf(2 + i)}">
        <span class="rung-label">${isStart ? "START" : isCurrent ? "YOU ARE HERE" : ""}</span>${wordTiles(word, { goldAt })}
        <span class="rung-label"></span>
      </div>`,
    );
  });
  const climbSoFar = ladder
    .map((w, i) => {
      if (i === 0) return `<li><b>${w.toUpperCase()}</b> — start</li>`;
      const prev = ladder[i - 1];
      const letter = [...w].find((ch, j) => ch !== prev[j]);
      return `<li>${w.toUpperCase()} — <span class="gold-letter">${letter.toUpperCase()}</span> fills the code</li>`;
    })
    .join("");
  return `<div class="screen play len-${len}">
    <header class="topbar">
      <div class="brand">CODE TOWER</div>
      <div class="rule-strip">Change ONE letter to climb — each change fills the CODE</div>
      <button class="ghost-btn" data-action="map">Map</button>
    </header>
    <div class="play-grid">
      <aside class="rail rail-left panel">
        <div class="rail-title">TOWER ${s.towerIndex + 1} <span class="len-pill len-${len}">${LEN_NAME[len]}</span></div>
        <div class="stat"><span class="stat-label">PAR</span><span class="stat-value">${tower.par}</span></div>
        <div class="stat"><span class="stat-label">MOVES</span><span class="stat-value">${s.moves}</span></div>
        <div class="stat"><span class="stat-label">MISTAKES</span>${mistakeDots(s.mistakes)}</div>
        <div class="stat"><span class="stat-label">HINTS</span><span class="stat-value">${s.hintsUsed}</span></div>
        <div class="rail-buttons">
          <button class="action-btn" data-action="hint">HINT (H)</button>
          <button class="action-btn" data-action="undo">UNDO (U)</button>
          <button class="action-btn" data-action="retry">RETRY</button>
        </div>
      </aside>
      <main class="tower-col">
        ${codePlate(tower.code, s.codeLetters)}
        <div class="tower-panel">
          <div class="tower" style="--tile:${tileSize}px">${rows.join("")}</div>
        </div>
        ${feedbackLine(game)}
      </main>
      <aside class="rail rail-right panel">
        <div class="rail-title">CLIMB SO FAR</div>
        <ol class="climb-list">${climbSoFar}</ol>
        <div class="rail-title">CODE PROGRESS</div>
        <div class="code-mini">${s.codeLetters.map((ch) => `<span class="code-mini-filled">${ch}</span>`).join("")}<span class="code-mini-left">${"_".repeat(tower.par - s.codeLetters.length)}</span></div>
        <p class="rail-note">The code is ${tower.par} letters long. Follow the hint (H) to stay on the code path.</p>
      </aside>
    </div>
    ${keyboardHtml()}
  </div>`;
}

function winHtml(game) {
  const s = game.state;
  const tower = s.tower;
  const pathHtml = s.rungs
    .map((w, i) => {
      const goldAt = new Set();
      if (i > 0) {
        const prev = s.rungs[i - 1];
        for (let j = 0; j < w.length; j++) if (w[j] !== prev[j]) goldAt.add(j);
      }
      return `<div class="win-rung">${wordTiles(w, { goldAt, small: true })}</div>`;
    })
    .join(`<div class="win-arrow">↓</div>`);
  return `<div class="screen win len-${tower.len}">
    <header class="topbar">
      <div class="brand">CODE TOWER</div>
      <div class="rule-strip">Summit reached — ${tower.start.toUpperCase()} &rarr; ${tower.target.toUpperCase()}</div>
      <button class="ghost-btn" data-action="map">Map</button>
    </header>
    <div class="win-grid">
      <div class="win-path panel">
        <div class="rail-title">YOUR CLIMB</div>
        ${pathHtml}
      </div>
      <div class="win-main">
        <h1 class="win-title">${s.cracked ? "CODE CRACKED" : "CODE REVEALED"}</h1>
        <div class="win-code">${[...tower.code].map((ch) => `<span class="win-code-tile">${ch}</span>`).join("")}</div>
        <p class="win-code-note">${
          s.cracked
            ? `Your climb spelled it — every changed letter landed in the code.`
            : `Your climb spelled ${s.codeLetters.join("").toUpperCase() || "—"} — the tower's code was ${tower.code.toUpperCase()}. Take the hint (H) next time to crack it.`
        }</p>
        <div class="win-stars">${starsRow(s.lastStars)}</div>
        <div class="win-breakdown">
          <span><b>${s.moves}</b> moves vs par <b>${tower.par}</b></span>
          <span><b>${s.mistakes}</b> mistake${s.mistakes === 1 ? "" : "s"}</span>
          <span><b>${s.hintsUsed}</b> hint${s.hintsUsed === 1 ? "" : "s"}</span>
          <span>${s.lastStars} star${s.lastStars === 1 ? "" : "s"} earned</span>
        </div>
        <div class="win-buttons">
          <button class="start-btn" data-action="next">NEXT TOWER ▶</button>
          <button class="ghost-btn" data-action="retry">Replay this tower</button>
          <button class="ghost-btn" data-action="map">Tower map</button>
        </div>
      </div>
    </div>
  </div>`;
}

function failHtml(game) {
  const s = game.state;
  const tower = s.tower;
  return `<div class="screen fail len-${tower.len}">
    <header class="topbar">
      <div class="brand">CODE TOWER</div>
      <div class="rule-strip">${tower.start.toUpperCase()} &rarr; ${tower.target.toUpperCase()} — par ${tower.par}</div>
      <button class="ghost-btn" data-action="map">Map</button>
    </header>
    <div class="fail-main">
      <h1 class="fail-title">OUT OF MISTAKES</h1>
      <p class="fail-text">Three wrong words ended this climb. The tower keeps its secret — this time.</p>
      ${codePlate(tower.code, [])}
      <p class="fail-code-note">The code was <b>${tower.code.toUpperCase()}</b>. Climb again and follow the hint (H) to crack it.</p>
      <div class="win-buttons">
        <button class="start-btn" data-action="retry">TRY AGAIN ↻</button>
        <button class="ghost-btn" data-action="map">Tower map</button>
      </div>
    </div>
  </div>`;
}

// --- entry point -----------------------------------------------------------

export function render(game) {
  const app = document.getElementById("app");
  const screen = game.state.screen;
  let html = "";
  if (screen === "howto") html = howtoHtml(game);
  else if (screen === "map") html = mapHtml(game);
  else if (screen === "play") html = playHtml(game);
  else if (screen === "win") html = winHtml(game);
  else if (screen === "fail") html = failHtml(game);
  app.innerHTML = html;
  app.dataset.screen = screen;
}

// One delegated click handler for every button in the app.
export function bindClicks(game) {
  const app = document.getElementById("app");
  app.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "key") {
      game.typeLetter(el.dataset.key);
    } else if (action === "backspace") {
      game.backspace();
    } else if (action === "submit") {
      game.submitDraft();
    } else if (action === "hint") {
      game.hint();
    } else if (action === "undo") {
      game.undo();
    } else if (action === "retry") {
      game.retry();
    } else if (action === "next") {
      game.nextTower();
    } else if (action === "map") {
      game.toMap();
    } else if (action === "howto") {
      game.toHowto();
    } else if (action === "start") {
      game.startFirstOfLength(4);
    } else if (action === "start-length") {
      game.startFirstOfLength(Number(el.dataset.len));
    } else if (action === "start-tower") {
      game.startTower(Number(el.dataset.index));
    } else {
      return;
    }
    render(game);
  });
}
