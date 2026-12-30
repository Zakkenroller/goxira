/* Goxira's rules, capture solver and Atari Go opponent. No dependencies; runs in a page or in Node.
   A board is a Uint8Array(81): 0 empty, 1 Black, 2 White. A point is y*9+x, counted from the top left. */
(function (root) {
const N = 9, A = N * N, B = 1, W = 2;
const NB = Array.from({ length: A }, (_, p) => {
  const x = p % N, y = (p / N) | 0, r = [];
  if (x) r.push(p - 1); if (x < N - 1) r.push(p + 1); if (y) r.push(p - N); if (y < N - 1) r.push(p + N);
  return r;
});
const other = c => 3 - c;
const name = p => p < 0 ? 'pass' : 'ABCDEFGHJ'[p % N] + (N - ((p / N) | 0));

/* The group at p: its stones and its liberties. */
function group(b, p) {
  const c = b[p], seen = new Uint8Array(A), s = [p], l = [];
  seen[p] = 1;
  for (let i = 0; i < s.length; i++) for (const n of NB[s[i]]) {
    if (seen[n]) continue;
    if (!b[n]) { seen[n] = 1; l.push(n); } else if (b[n] === c) { seen[n] = 1; s.push(n); }
  }
  return { s, l };
}
/* Every group of one colour (or both). */
function groups(b, c) {
  const seen = new Uint8Array(A), r = [];
  for (let p = 0; p < A; p++) if (b[p] && !seen[p] && (!c || b[p] === c)) {
    const g = group(b, p); g.c = b[p]; for (const q of g.s) seen[q] = 1; r.push(g);
  }
  return r;
}
/* Play c at p. Returns {b, cap, ko} or null when the move is illegal. ko is the point that may not be retaken at once. */
function play(b, p, c, ko = -1) {
  if (b[p] || p === ko) return null;
  const n = b.slice(), cap = []; n[p] = c;
  for (const q of NB[p]) if (n[q] === other(c)) {
    const g = group(n, q);
    if (!g.l.length) for (const s of g.s) { n[s] = 0; cap.push(s); }
  }
  const g = group(n, p);
  if (!g.l.length) return null;
  return { b: n, cap, ko: cap.length === 1 && g.s.length === 1 && g.l.length === 1 ? cap[0] : -1 };
}
const legal = (b, c, ko = -1) => { const r = []; for (let p = 0; p < A; p++) if (!b[p] && p !== ko && play(b, p, c, ko)) r.push(p); return r; };

/* ---- Capture solver ----
   attack(): can the side to move force the capture of the group at t? Returns the winning point, or -1.
   defend(): can the group at t get away when its owner moves? Returns the saving point, or -1.
   A group that reaches three liberties counts as away. */
function attackMoves(b, t, net) {
  const g = group(b, t), l = g.l;
  if (l.length === 1) return l;
  if (l.length > 2) return [];
  if (!net) return l;
  const r = new Set(l);
  for (const p of l) for (const q of NB[p]) if (!b[q]) { r.add(q); if (net > 1) for (const z of NB[q]) if (!b[z]) r.add(z); }
  return [...r];
}
function attack(b, t, ko = -1, depth = 40, net = 1) {
  const c = other(b[t]), g = group(b, t);
  if (g.l.length === 1) return g.l[0] !== ko && play(b, g.l[0], c, ko) ? g.l[0] : -1;
  if (g.l.length > 2 || depth <= 0) return -1;
  for (const p of attackMoves(b, t, net)) {
    const r = play(b, p, c, ko); if (!r) continue;
    if (defend(r.b, t, r.ko, depth - 1, g.l.includes(p) ? net : 0) < 0) return p;
  }
  return -1;
}
function defendMoves(b, t) {
  const g = group(b, t), r = new Set(g.l), foe = other(b[t]), done = new Set();
  for (const s of g.s) for (const n of NB[s]) if (b[n] === foe && !done.has(n)) {
    const h = group(b, n); for (const q of h.s) done.add(q);
    if (h.l.length <= 2) for (const q of h.l) r.add(q);
  }
  /* second-line stones round a net can be put in atari too */
  if (g.l.length === 2) for (const p of g.l) for (const n of NB[p]) if (b[n] === foe && !done.has(n)) {
    const h = group(b, n); for (const q of h.s) done.add(q);
    if (h.l.length <= 2) for (const q of h.l) r.add(q);
  }
  return [...r];
}
function defend(b, t, ko = -1, depth = 40, net = 0) {
  const c = b[t];
  if (group(b, t).l.length > 2) return 0;
  if (depth <= 0) return 0;
  for (const p of defendMoves(b, t)) {
    const r = play(b, p, c, ko); if (!r) continue;
    const L = group(r.b, t).l.length;
    if (L > 2) return p;
    if (L < 2) continue;
    if (attack(r.b, t, r.ko, depth - 1, net) < 0) return p;
  }
  return -1;
}
/* Every group of colour c that the other side, to move, can capture by force. */
const doomed = (b, c, ko = -1, depth = 24, net = 0) => groups(b, c).filter(g => g.l.length <= 2 && attack(b, g.s[0], ko, depth, net) >= 0);

/* Moves for c after which nothing of c's can be captured by force; a capture always counts. */
function safeMoves(b, c, ko = -1, depth = 16) {
  return legal(b, c, ko).filter(p => { const r = play(b, p, c, ko); return r.cap.length || !doomed(r.b, c, r.ko, depth).length; });
}

/* ---- The Atari Go opponent: nine levels ----
   see   chance of noticing a stone it can capture
   save  chance of noticing its own stones in atari
   care  chance of avoiding a move that leaves its new stones in atari
   read  chance of reading a forced capture, for itself or against it
   aim   how strongly it goes for atari and few liberties, against playing at random nearby */
const LEVELS = [null,
  { see: .30, save: .10, care: .25, read: 0, aim: .1, say: 'Plays almost at random and misses most captures' },
  { see: .50, save: .25, care: .45, read: 0, aim: .2, say: 'Spots about half of the easy captures' },
  { see: .70, save: .45, care: .65, read: 0, aim: .35, say: 'Usually spots a capture but forgets about its own stones' },
  { see: .85, save: .65, care: .80, read: 0, aim: .5, say: 'Rarely misses a capture but sometimes leaves stones in atari' },
  { see: .95, save: .82, care: .92, read: .1, aim: .65, say: 'Defends its stones and attacks yours' },
  { see: 1, save: .93, care: .98, read: .3, aim: .75, say: 'Makes few careless mistakes and sometimes sets a trap' },
  { see: 1, save: 1, care: 1, read: .5, aim: .85, say: 'Reads some ladders and nets' },
  { see: 1, save: 1, care: 1, read: .75, aim: .95, say: 'Reads most ladders and nets' },
  { see: 1, save: 1, care: 1, read: .92, aim: 1, say: 'Misses very little' }];

function pick(b, c, level, ko = -1, rnd = Math.random) {
  const L = LEVELS[level], all = legal(b, c, ko);
  if (!all.length) return -1;
  const foe = other(c), hers = groups(b, foe), mine = groups(b, c), any = a => a[(rnd() * a.length) | 0];
  const eat = hers.filter(g => g.l.length === 1 && all.includes(g.l[0]));
  if (eat.length && rnd() < L.see) return any(eat).l[0];
  const saw = rnd() < L.save && mine.some(g => g.l.length === 1), reads = rnd() < L.read;
  if (reads) for (const g of hers) if (g.l.length === 2) { const p = attack(b, g.s[0], ko, 20, 1); if (p >= 0) return p; }
  let best = [], top = -1e9;
  const live = mine.length + hers.length > 0;
  for (const p of all) {
    if (NB[p].every(q => b[q] === c)) continue;                     /* do not fill an eye */
    const r = play(b, p, c, ko), g = group(r.b, p);
    let s = rnd() * 6;
    const x = p % N, y = (p / N) | 0, near = live && [-2, -1, 0, 1, 2].some(d => [-2, -1, 0, 1, 2].some(e => x + d >= 0 && x + d < N && y + e >= 0 && y + e < N && b[(y + e) * N + x + d]));
    if (near) s += 4; if (!x || !y || x === N - 1 || y === N - 1) s -= 3;
    if (g.l.length === 1 && rnd() < L.care) s -= 60;
    if (saw && groups(r.b, c).some(h => h.l.length === 1)) s -= 50;
    let k = 0;
    for (const h of groups(r.b, foe)) k += h.l.length === 1 ? 5 : h.l.length === 2 ? 2.5 : 0;
    for (const h of groups(r.b, c)) k -= h.l.length === 1 ? 6 : h.l.length === 2 ? 3 : 0;
    s += k * L.aim * 1.6 + Math.min(g.l.length, 5) * L.aim;
    if (reads && doomed(r.b, c, r.ko, 16, 1).length) s -= 40;
    if (s > top) { top = s; best = [p]; } else if (s === top) best.push(p);
  }
  return best.length ? any(best) : any(all);
}

/* Proof that c can take the group at t in Atari Go, whatever the owner does. The owner may answer
   with any legal move, and taking a stone first counts as an answer. The owner is to move. */
function certain(b, t, ko, depth = 40) {
  if (depth < 0) return false;
  const c = b[t];
  for (const p of legal(b, c, ko)) {
    const r = play(b, p, c, ko); if (r.cap.length) return false;
    const q = attack(r.b, t, r.ko, 36, 0); if (q < 0) return false;
    const z = play(r.b, q, other(c), r.ko); if (!z) return false;
    if (z.b[t] && !certain(z.b, t, z.ko, depth - 2)) return false;
  }
  return true;
}
/* The best try for the owner of the group at t, which is in atari or short of liberties.
   safe is true when the other side can no longer catch it. null when nothing gains a second liberty. */
function rescue(b, t, ko = -1) {
  const c = b[t], foe = other(c), g = group(b, t), tries = new Set(g.l);
  for (const s of g.s) for (const n of NB[s]) if (b[n] === foe) { const h = group(b, n); if (h.l.length === 1) tries.add(h.l[0]); }
  let best = null;
  for (const p of tries) {
    const r = play(b, p, c, ko); if (!r) continue;
    const n = group(r.b, t).l.length; if (n < 2) continue;
    const m = { p, safe: n > 2 || attack(r.b, t, r.ko, 40, 1) < 0, n, cap: r.cap.length };
    if (!best || (m.safe - best.safe || (m.cap > 0) - (best.cap > 0) || m.n - best.n) > 0) best = m;
  }
  return best;
}

/* The Black moves worth looking at again after an Atari Go game, oldest first, at most max of them.
   seq is [{b, ko, p}], the position before each Black move and the move played.
   A won game gives only captures that were missed; a lost one also gives moves that let White win stones. */
function turningPoints(seq, won, max = 3, race = false) {
  const found = [], prey0 = new Set(); let wide = null, lastDanger = 1e9;
  for (let i = seq.length - 1; i >= 0 && found.length < max; i--) {
    const { b, ko, p } = seq[i];
    const prey = groups(b, W).filter(g => g.l.length === 1 && g.l[0] !== ko), eat = [...new Set(prey.map(g => g.l[0]))];
    /* when several captures are needed, saving more stones than you could take is not a mistake */
    if (race && eat.length && !eat.includes(p)) { const at = groups(b, B).filter(g => g.l.length === 1), r = play(b, p, B, ko), kept = at.filter(g => r && r.b[g.s[0]] && group(r.b, g.s[0]).l.length > 1).reduce((n, g) => n + g.s.length, 0); if (r && (r.cap.length || kept >= Math.max(...prey.map(g => g.s.length)))) continue; }
    if (eat.length && !eat.includes(p)) {
      /* missing the same stones for several turns is one mistake */
      const ring = prey.flatMap(g => g.s); if (!ring.some(q => prey0.has(q))) found.push({ kind: 'missed', i, b, ko, played: p, ok: eat, ring });
      for (const q of ring) prey0.add(q); continue;
    }
    if (won || lastDanger - i < 3) continue;
    const r = play(b, p, B, ko); if (!r) continue;
    let hit = null;
    for (const g of doomed(r.b, B, r.ko, 16)) {
      const w = attack(r.b, g.s[0], r.ko, 16, 0), z = w >= 0 && play(r.b, w, W, r.ko);
      if (z && (z.cap.length || certain(z.b, g.s[0], z.ko))) { hit = { g, w }; break; }
    }
    if (!hit) continue;
    const ok = safeMoves(b, B, ko);
    if (!ok.length || ok.includes(p)) continue;
    const t = { kind: 'danger', i, b, ko, played: p, ok, w: hit.w, at: hit.g.s[0], ring: hit.g.s.filter(s => b[s] === B) };
    if (ok.length <= 14) { found.push(t); lastDanger = i; } else wide = wide || t;
  }
  return found.length ? found.reverse() : wide ? [wide] : [];
}

/* ---- Connecting and cutting ----
   joins():  the owner of t and u moves. Can it link them within d moves, whatever the other side does? Returns the move, or -1.
   severs(): the other side moves. Can it stop that? Returns the move, 81 for "already apart", or -1. */
function between(b, t, u) {
  const a = group(b, t), c = group(b, u), foe = other(b[t]), near = (p, g) => g.s.some(s => Math.abs(s % N - p % N) < 3 && Math.abs(((s / N) | 0) - ((p / N) | 0)) < 3), r = new Set();
  for (const g of [a, c]) {
    for (const p of g.l) { r.add(p); for (const n of NB[p]) if (!b[n]) r.add(n); }
    for (const s of g.s) for (const n of NB[s]) if (b[n] === foe) { const h = group(b, n); if (h.l.length < 3) for (const p of h.l) r.add(p); }
  }
  const both = [...r].filter(p => near(p, a) && near(p, c)), touch = p => +a.l.includes(p) + c.l.includes(p);
  return both.sort((p, q) => touch(q) - touch(p));
}
function joins(b, t, u, ko = -1, d = 5, memo = new Map()) {
  if (d < 1) return -1;
  const k = 'j' + d + ':' + ko + ':' + b.join(''); if (memo.has(k)) return memo.get(k);
  let z = -1;
  for (const p of between(b, t, u)) {
    const r = play(b, p, b[t], ko); if (!r) continue;
    const g = group(r.b, t);
    if (g.s.includes(u) ? g.l.length > 1 : d > 2 && severs(r.b, t, u, r.ko, d - 1, memo) < 0) { z = p; break; }
  }
  memo.set(k, z); return z;
}
function severs(b, t, u, ko = -1, d = 5, memo = new Map()) {
  if (group(b, t).s.includes(u)) return -1;
  if (d < 2) return A;
  const k = 's' + d + ':' + ko + ':' + b.join(''); if (memo.has(k)) return memo.get(k);
  const c = other(b[t]); let z = -1;
  for (const p of [...between(b, t, u), -1]) {
    const r = p < 0 ? { b, ko: -1 } : play(b, p, c, ko); if (!r) continue;
    if (!r.b[t] || !r.b[u] || joins(r.b, t, u, r.ko, d - 1, memo) < 0) { z = p < 0 ? A : p; break; }
  }
  memo.set(k, z); return z;
}

/* ---- Life and death ----
   settled(): is the chain at t alive even if its owner never answers again (Benson's rule: two eyes that cannot be broken)? */
function settled(b, t) {
  const c = b[t]; if (!c) return false;
  let X = groups(b, c), R = []; const of = new Int16Array(A).fill(-1); X.forEach((g, i) => { for (const s of g.s) of[s] = i; });
  const seen = new Uint8Array(A);
  for (let p = 0; p < A; p++) if (b[p] !== c && !seen[p]) {
    const q = [p], rim = new Set(); seen[p] = 1;
    for (let i = 0; i < q.length; i++) for (const n of NB[q[i]]) if (b[n] === c) rim.add(of[n]); else if (!seen[n]) { seen[n] = 1; q.push(n); }
    const e = q.filter(z => !b[z]); R.push({ rim, eye: new Set([...rim].filter(x => e.every(z => NB[z].some(n => of[n] === x)))) });
  }
  let live = new Set(X.map((_, i) => i));
  for (;;) {
    const n = new Set([...live].filter(i => R.filter(r => r.eye.has(i)).length > 1));
    const k = R.filter(r => [...r.rim].every(i => n.has(i)));
    if (n.size === live.size && k.length === R.length) return live.has(of[t]);
    live = n; R = k; if (!live.has(of[t])) return false;
  }
}
/* The points that matter to a walled-in group: what it can reach, plus enemy stones cut off inside. */
function inside(b, t) {
  const foe = other(b[t]), q = [t], F = new Set(q);
  for (let i = 0; i < q.length; i++) for (const n of NB[q[i]]) if (b[n] !== foe && !F.has(n)) { F.add(n); q.push(n); }
  const r = new Set(q.filter(p => !b[p]));
  for (const g of groups(b, foe)) if (g.l.length && g.l.every(p => F.has(p))) for (const s of g.s) r.add(s);
  return [...r];
}
/* Does the group at t live? turn is who moves next. Kos, sekis and repeats count for whoever lean favours
   (1 the attacker, -1 the owner), so an answer that is the same both ways does not depend on them. */
function lives(b, t, turn, ko, room, lean, passed = false, memo = new Map()) {
  if (!b[t]) return false;
  const k = turn + (passed ? 'p' : '') + ko + ':' + b.join(''); if (memo.has(k)) return memo.get(k);
  if (settled(b, t)) { memo.set(k, true); return true; }
  const own = b[t], mine = turn === own; memo.set(k, lean < 0);
  const free = mine ? lean < 0 : lean > 0; let z = !mine;
  for (const p of room) {
    if (b[p]) continue; const r = play(b, p, turn, free ? -1 : ko); if (!r) continue;
    if (lives(r.b, t, other(turn), r.ko, room, lean, false, memo) === mine) { z = mine; break; }
  }
  if (z !== mine) { const v = passed ? lean < 0 : lives(b, t, other(turn), -1, room, lean, true, memo); if (v === mine) z = mine; }
  memo.set(k, z); return z;
}
/* 'lives', 'dies' or 'unclear' (a ko or a seki decides it). */
function fate(b, t, turn, ko = -1, room = inside(b, t)) {
  if (room.length > 10) return 'unclear';
  const x = lives(b, t, turn, ko, room, 1), y = lives(b, t, turn, ko, room, -1);
  return x && y ? 'lives' : !x && !y ? 'dies' : 'unclear';
}
/* A move for turn that reaches the wanted fate, or -1. */
function decide(b, t, turn, want, ko = -1, room = inside(b, t)) {
  for (const p of room) { if (b[p]) continue; const r = play(b, p, turn, ko); if (r && (r.b[t] ? fate(r.b, t, other(turn), r.ko, room) : 'dies') === want) return p; }
  return -1;
}

/* ---- Eyes ----
   Empty points surrounded by one colour: real when a single chain surrounds it, false when a chain beside it has no other liberty. */
function eyes(b, c) {
  const r = [];
  for (let p = 0; p < A; p++) if (!b[p] && NB[p].every(n => b[n] === c)) {
    const first = group(b, NB[p][0]).s, whole = NB[p].every(n => first.includes(n)), weak = NB[p].find(n => group(b, n).l.length === 1);
    r.push({ p, real: whole && weak === undefined, false: !whole && weak !== undefined });
  }
  return r;
}

root.Go = { N, A, B, W, NB, other, name, group, groups, play, legal, attack, defend, doomed, safeMoves, certain, rescue, LEVELS, pick, turningPoints, joins, severs, between, settled, inside, lives, fate, decide, eyes };
})(typeof globalThis !== 'undefined' ? globalThis : self);
