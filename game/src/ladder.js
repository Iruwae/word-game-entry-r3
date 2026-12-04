// ladder.js — the word-ladder engine: neighbours, BFS par, hints.
//
// One idea, used everywhere: for words of one length, two words are
// neighbours when they differ in exactly one letter. A wildcard-pattern
// index ("c*ld" -> cold, cord, card ...) finds neighbours in O(1), and
// one BFS from the target stamps the shortest distance (par) on every
// reachable word. Hints walk one step down that distance field toward
// the target. Nothing here knows about screens or scoring; game.js owns
// the state machine and render.js owns the DOM.
import { WORDS } from "./words.js";

// Pool every array together and regroup by exact length, dropping
// duplicates and anything that is not 4, 5 or 6 letters. The raw arrays
// in words.js are a first pass; this is the graph the game actually
// walks, so a word that landed in the wrong group still plays.
export function poolWords() {
  const byLen = { 4: new Set(), 5: new Set(), 6: new Set() };
  for (const list of Object.values(WORDS)) {
    for (const w of list) {
      if (w.length >= 4 && w.length <= 6) byLen[w.length].add(w);
    }
  }
  return {
    4: [...byLen[4]].sort(),
    5: [...byLen[5]].sort(),
    6: [...byLen[6]].sort(),
  };
}

// How many letters differ between two same-length words.
export function letterDiff(a, b) {
  if (a.length !== b.length) return -1;
  let diffs = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diffs++;
  return diffs;
}

export function differsByOne(a, b) {
  return letterDiff(a, b) === 1;
}

// The letter the new word introduces at the one changed position.
export function changedLetter(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return b[i];
  }
  return "";
}

// A ladder for one word length: the word set, the pattern index, BFS.
export class Ladder {
  constructor(words) {
    this.len = words[0] ? words[0].length : 0;
    this.words = words;
    this.set = new Set(words);
    this.index = new Map();
    for (const w of words) {
      for (let i = 0; i < w.length; i++) {
        const key = w.slice(0, i) + "*" + w.slice(i + 1);
        let bucket = this.index.get(key);
        if (!bucket) this.index.set(key, (bucket = []));
        bucket.push(w);
      }
    }
    this.distCache = new Map();
  }

  isWord(word) {
    return typeof word === "string" && word.length === this.len && this.set.has(word);
  }

  neighbours(word) {
    const out = new Set();
    for (let i = 0; i < word.length; i++) {
      const bucket = this.index.get(word.slice(0, i) + "*" + word.slice(i + 1));
      if (bucket) for (const w of bucket) if (w !== word) out.add(w);
    }
    return [...out].sort();
  }

  // BFS from the target: every reachable word -> its shortest distance.
  distancesFrom(target) {
    const hit = this.distCache.get(target);
    if (hit) return hit;
    const dist = new Map([[target, 0]]);
    const queue = [target];
    for (let head = 0; head < queue.length; head++) {
      const w = queue[head];
      const d = dist.get(w);
      for (const n of this.neighbours(w)) {
        if (!dist.has(n)) {
          dist.set(n, d + 1);
          queue.push(n);
        }
      }
    }
    this.distCache.set(target, dist);
    return dist;
  }

  // One shortest path from start to target, as a word list, or null.
  shortestPath(start, target) {
    const dist = this.distancesFrom(target);
    if (!dist.has(start)) return null;
    const path = [start];
    let word = start;
    while (word !== target) {
      const d = dist.get(word);
      const next = this.neighbours(word).find((n) => dist.get(n) === d - 1);
      if (!next) return null;
      path.push(next);
      word = next;
    }
    return path;
  }

  // One optimal next word from `current` toward `target`, or null when
  // the target is unreachable or already reached.
  hintNext(current, target) {
    const dist = this.distancesFrom(target);
    const d = dist.get(current);
    if (d === undefined || d === 0) return null;
    const options = this.neighbours(current).filter((n) => dist.get(n) === d - 1);
    return options.length ? options[0] : null;
  }
}

const ladders = new Map();
let pooledCache = null;

// The pooled dictionary, built once: every length's list, sorted.
export function pooledDictionary() {
  if (!pooledCache) pooledCache = poolWords();
  return pooledCache;
}

// The ladder for a length, built once and cached.
export function ladderFor(len) {
  let ladder = ladders.get(len);
  if (!ladder) {
    ladder = new Ladder(pooledDictionary()[len] || []);
    ladders.set(len, ladder);
  }
  return ladder;
}

// Re-verify one climb from scratch: both ends are dictionary words, the
// BFS par matches the recorded par, the recorded code path is a real
// ladder of the right length, and its changed letters spell the code.
// Returns { ok: true } or { ok: false, reason }.
export function verifyTower(tower) {
  if (!tower || typeof tower !== "object") return { ok: false, reason: "no tower" };
  const { start, target, par, code, len, path } = tower;
  const ladder = ladderFor(len);
  if (!ladder.isWord(start)) return { ok: false, reason: `start ${start} not in dictionary` };
  if (!ladder.isWord(target)) return { ok: false, reason: `target ${target} not in dictionary` };
  const dist = ladder.distancesFrom(target);
  if (dist.get(start) !== par) {
    return { ok: false, reason: `par mismatch: BFS says ${dist.get(start)}, recorded ${par}` };
  }
  if (!Array.isArray(path) || path.length !== par + 1) {
    return { ok: false, reason: "code path has the wrong length" };
  }
  if (path[0] !== start || path[par] !== target) {
    return { ok: false, reason: "code path does not run start to target" };
  }
  let spelled = "";
  for (let i = 0; i < par; i++) {
    if (!differsByOne(path[i], path[i + 1])) {
      return { ok: false, reason: `rung ${i} to ${i + 1} is not one letter apart` };
    }
    spelled += changedLetter(path[i], path[i + 1]);
  }
  if (spelled !== code) {
    return { ok: false, reason: `code path spells ${spelled}, not ${code}` };
  }
  if (code.length !== par || !ladderFor(code.length).isWord(code)) {
    return { ok: false, reason: `code ${code} is not a dictionary word` };
  }
  return { ok: true };
}
