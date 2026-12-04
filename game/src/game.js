// game.js — the state machine: climb, code, mistakes, stars.
//
// One climb is a tower { start, target, par, code, len, path }. The
// player types a word; when it is a real dictionary word exactly one
// letter from the current rung, the tower grows one rung and the changed
// letter fills the next slot of the secret code. Three mistakes end the
// climb. Stars come from moves against par: at par is 3 stars, par + 1
// is 2, anything more is 1. The hint follows the tower's own code path
// when the player is still on it, so a player who takes hints always
// cracks the code; otherwise it is one BFS step toward the target.
// This file knows nothing about the DOM; render.js draws the state.
import { changedLetter, differsByOne, ladderFor, verifyTower } from "./ladder.js";

export const MAX_MISTAKES = 3;

// Stars earned are kept across sessions in localStorage; a browser that
// refuses storage simply starts fresh each visit.
const STORE_KEY = "code-tower-stars-v1";

function loadStars() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveStars(stars) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(stars));
  } catch {
    // Storage is a nicety, never a blocker.
  }
}

// A tower's key inside the stars map: length + start + target.
export function towerKey(tower) {
  return `${tower.len}:${tower.start}>${tower.target}`;
}

export function createGame(towers) {
  // Fail-soft: a climb that does not verify at load is hidden, never
  // shown broken. A tower list that verifies to nothing is a bug, not a
  // game, so the caller still gets an empty list to notice.
  const good = [];
  const broken = [];
  for (const tower of towers) {
    const check = verifyTower(tower);
    if (check.ok) good.push(tower);
    else broken.push({ tower, reason: check.reason });
  }

  const state = {
    screen: "howto", // howto | map | play | win | fail
    towers: good,
    broken,
    towerIndex: 0,
    tower: null,
    rungs: [], // words climbed so far, starting with the start word
    codeLetters: [], // changed letters, in climb order
    draft: "", // letters typed for the next rung
    moves: 0,
    mistakes: 0,
    hintsUsed: 0,
    feedback: "",
    feedbackKind: "", // "" | "good" | "bad" | "hint"
    stars: loadStars(),
    lastStars: 0,
    cracked: false,
    lengthFilter: 0, // 0 = all lengths on the map
  };

  function currentWord() {
    return state.rungs[state.rungs.length - 1];
  }

  function towerStars(tower) {
    return state.stars[towerKey(tower)] || 0;
  }

  function totalStars() {
    let earned = 0;
    for (const tower of state.towers) earned += towerStars(tower);
    return { earned, possible: state.towers.length * 3 };
  }

  function towersByLength(len) {
    return state.towers.filter((t) => t.len === len);
  }

  function startTower(index) {
    const tower = state.towers[index];
    if (!tower) return;
    state.towerIndex = index;
    state.tower = tower;
    state.rungs = [tower.start];
    state.codeLetters = [];
    state.draft = "";
    state.moves = 0;
    state.mistakes = 0;
    state.hintsUsed = 0;
    state.feedback = `Climb from ${tower.start.toUpperCase()} to ${tower.target.toUpperCase()} — change ONE letter at a time.`;
    state.feedbackKind = "";
    state.cracked = false;
    state.lastStars = 0;
    state.screen = "play";
  }

  // The next word on the tower's code path, when the player is still on
  // it; otherwise one BFS step toward the target.
  function hintWord() {
    const tower = state.tower;
    if (!tower) return null;
    const onPath =
      state.rungs.length <= tower.path.length &&
      tower.path.slice(0, state.rungs.length).every((w, i) => w === state.rungs[i]);
    if (onPath && state.rungs.length < tower.path.length) {
      return tower.path[state.rungs.length];
    }
    return ladderFor(tower.len).hintNext(currentWord(), tower.target);
  }

  function submitDraft() {
    const tower = state.tower;
    if (!tower || state.screen !== "play") return;
    const word = state.draft.trim().toLowerCase();
    const ladder = ladderFor(tower.len);
    if (word.length !== tower.len) {
      state.feedback = `Type a ${tower.len}-letter word first.`;
      state.feedbackKind = "bad";
      return;
    }
    if (!ladder.isWord(word)) {
      state.mistakes += 1;
      state.feedback = `"${word.toUpperCase()}" is not in the dictionary — mistake ${state.mistakes} of ${MAX_MISTAKES}.`;
      state.feedbackKind = "bad";
      state.draft = "";
      if (state.mistakes >= MAX_MISTAKES) endClimb(false);
      return;
    }
    const current = currentWord();
    if (word === current) {
      state.feedback = `That is the rung you are standing on — change ONE letter.`;
      state.feedbackKind = "bad";
      return;
    }
    if (!differsByOne(word, current)) {
      state.mistakes += 1;
      state.feedback = `"${word.toUpperCase()}" changes more than one letter — mistake ${state.mistakes} of ${MAX_MISTAKES}.`;
      state.feedbackKind = "bad";
      state.draft = "";
      if (state.mistakes >= MAX_MISTAKES) endClimb(false);
      return;
    }
    const letter = changedLetter(current, word);
    state.rungs.push(word);
    state.codeLetters.push(letter);
    state.moves += 1;
    state.draft = "";
    if (word === tower.target) {
      state.cracked = state.codeLetters.join("") === tower.code;
      endClimb(true);
      return;
    }
    const left = tower.par - state.moves;
    state.feedback =
      `+1 rung — "${letter.toUpperCase()}" fills the CODE. ` +
      (left > 0 ? `${left} rung${left === 1 ? "" : "s"} to par.` : `Par reached — keep climbing.`);
    state.feedbackKind = "good";
  }

  function endClimb(won) {
    const tower = state.tower;
    if (won) {
      const stars = state.moves <= tower.par ? 3 : state.moves === tower.par + 1 ? 2 : 1;
      state.lastStars = stars;
      const key = towerKey(tower);
      if (stars > (state.stars[key] || 0)) {
        state.stars[key] = stars;
        saveStars(state.stars);
      }
      state.feedback = state.cracked
        ? `CODE CRACKED — ${tower.code.toUpperCase()}!`
        : `Summit! The code was ${tower.code.toUpperCase()}.`;
      state.feedbackKind = "good";
      state.screen = "win";
    } else {
      state.feedback = `Out of mistakes — the code was ${tower.code.toUpperCase()}. Try the climb again.`;
      state.feedbackKind = "bad";
      state.screen = "fail";
    }
  }

  function typeLetter(ch) {
    const tower = state.tower;
    if (!tower || state.screen !== "play") return;
    if (state.draft.length >= tower.len) return;
    if (!/^[a-z]$/.test(ch)) return;
    state.draft += ch;
  }

  function backspace() {
    if (state.screen !== "play") return;
    state.draft = state.draft.slice(0, -1);
  }

  function hint() {
    const tower = state.tower;
    if (!tower || state.screen !== "play") return;
    const next = hintWord();
    if (!next) {
      state.feedback = "No hint — the summit is already reached or unreachable.";
      state.feedbackKind = "bad";
      return;
    }
    state.draft = next;
    state.hintsUsed += 1;
    state.feedback = `Hint: ${next.toUpperCase()} keeps you on the code path. Press Enter to climb it.`;
    state.feedbackKind = "hint";
  }

  function undo() {
    if (state.screen !== "play") return;
    if (state.rungs.length <= 1) {
      state.feedback = "Nothing to undo — you are still on the first rung.";
      state.feedbackKind = "bad";
      return;
    }
    const removed = state.rungs.pop();
    state.codeLetters.pop();
    state.moves -= 1;
    state.draft = "";
    state.feedback = `Undid "${removed.toUpperCase()}" — back on ${currentWord().toUpperCase()}.`;
    state.feedbackKind = "";
  }

  function nextTower() {
    const next = (state.towerIndex + 1) % state.towers.length;
    startTower(next);
  }

  // First climb of a length, for the how-to screen's length choice.
  function startFirstOfLength(len) {
    const index = state.towers.findIndex((t) => t.len === len);
    startTower(index === -1 ? 0 : index);
  }

  function retry() {
    startTower(state.towerIndex);
  }

  function toMap() {
    state.screen = "map";
  }

  function toHowto() {
    state.screen = "howto";
  }

  return {
    state,
    currentWord,
    towerStars,
    totalStars,
    towersByLength,
    startTower,
    startFirstOfLength,
    submitDraft,
    typeLetter,
    backspace,
    hint,
    undo,
    nextTower,
    retry,
    toMap,
    toHowto,
  };
}
