/* Full 9×9 games: the KataGo engine (in engine/), nine opponent levels, scoring, and what a move cost. */
(function (root) {
const G = root.Go, { A, B, W, NB, groups, group, play, legal, pick } = G;

/* ---- Engine: a worker that loads once, on the first full game ---- */
let worker = null, ready = null, id = 1; const wait = new Map();
const base = () => new URL('engine/', document.baseURI).href;
function load(progress = () => {}) {
  if (ready) return ready;
  ready = new Promise((ok, no) => {
    const fail = m => { ready = null; worker?.terminate(); worker = null; for (const w of wait.values()) w[1](Error(m)); wait.clear(); no(Error(m)); };
    const slow = setTimeout(() => fail("The engine didn't start."), 9e4);
    try { worker = new Worker(base() + 'worker.js', { name: base() }); } catch (e) { return fail(e.message); }
    worker.onerror = e => fail(e.message || "The engine didn't load.");
    worker.onmessage = ({ data: m }) => {
      if (m.type === 'dl') progress(m.got);
      else if (m.type === 'katago:init_result') { clearTimeout(slow); m.ok ? ok() : fail(m.error || "The engine didn't start."); }
      else if (m.type === 'katago:fatal') fail(m.message);
      else if (m.type === 'katago:analyze_result') { const w = wait.get(m.id); wait.delete(m.id); if (w) m.ok ? w[0](m.analysis) : w[1](Error(m.error || "The engine couldn't finish.")); }
    };
    worker.postMessage({ type: 'katago:init', modelUrl: base() + 'net.bin', backend: 'auto' });
  });
  return ready;
}
const grid = b => Array.from({ length: 9 }, (_, y) => Array.from({ length: 9 }, (_, x) => [null, 'black', 'white'][b[y * 9 + x]]));
/* Replays a list of points (-1 is a pass), Black first. Returns every board and the point barred by ko. */
function replay(mv) {
  const bs = [new Uint8Array(A)]; let ko = -1;
  mv.forEach((p, i) => { if (p < 0) { bs.push(bs[bs.length - 1]); ko = -1; return; } const r = play(bs[bs.length - 1], p, i % 2 ? W : B, ko); if (!r) throw Error('bad move ' + i); bs.push(r.b); ko = r.ko; });
  return { bs, b: bs[bs.length - 1], ko };
}
/* What the engine thinks after these moves. lead is Black's lead in points; own is +1 Black to -1 White for each point. */
let line = Promise.resolve();
const analyze = (...q) => { const r = line.then(() => search(...q)); line = r.catch(() => {}); return r; }; /* one search at a time */
async function search(mv, visits, komi) {
  await load();
  const { bs } = replay(mv), n = bs.length, i = id++;
  const a = await new Promise((ok, no) => { wait.set(i, [ok, no]); worker.postMessage({
    type: 'katago:analyze', id: i, analysisGroup: 'interactive', modelUrl: base() + 'net.bin', backend: 'auto', board: grid(bs[n - 1]),
    previousBoard: n > 1 ? grid(bs[n - 2]) : undefined, previousPreviousBoard: n > 2 ? grid(bs[n - 3]) : undefined, currentPlayer: mv.length % 2 ? 'white' : 'black',
    moveHistory: mv.map((p, k) => ({ x: p < 0 ? -1 : p % 9, y: p < 0 ? -1 : (p / 9) | 0, player: k % 2 ? 'white' : 'black' })),
    komi, rules: 'chinese', topK: 20, visits, maxTimeMs: 20000, batchSize: 4, ownershipMode: 'tree', reuseTree: false, ignorePreRootHistory: false }); });
  const at = m => m.x < 0 ? -1 : m.y * 9 + m.x;
  return { lead: a.rootScoreLead, own: Array.from(a.ownership).slice(0, A), pol: Array.from(a.policy).slice(0, A),
    moves: [...a.moves].sort((p, q) => p.order - q.order).map(m => ({ p: at(m), lead: m.scoreLead, visits: m.visits, pv: m.pv })), raw: a };
}

/* ---- The opponent ----
   far   chance of a move by the Atari Go player (level cap), which fights nearby and ignores territory
   sharp how closely it follows the engine's instinct: low is loose, high is nearly its first choice; 0 plays the best move
   top   chance of simply playing the best move */
const LEVELS = [null,
  { far: 1, cap: 2, sharp: .5, say: 'Picks fights and forgets about territory' },
  { far: .7, cap: 3, sharp: .5, say: 'Mostly fights, but plays a sensible move now and then' },
  { far: .45, cap: 3, sharp: .6, say: 'Plays with a plan about half the time' },
  { far: .25, cap: 4, sharp: .7, say: 'Knows the big points but often loses track' },
  { far: .1, cap: 5, sharp: .85, say: 'Plays sensibly but makes loose moves' },
  { far: 0, cap: 5, sharp: 1.4, top: .1, say: 'Solid, but makes a mistake every few moves' },
  { far: 0, cap: 5, sharp: 2, top: .35, say: 'Makes few big mistakes' },
  { far: 0, cap: 5, sharp: 3, top: .7, say: 'Strong, with only small slips' },
  { far: 0, cap: 5, sharp: 0, say: 'Full strength' }];
const komi = lv => lv < 7 ? .5 : 6.5;
/* White's move (or either colour's, in tests). Passes once nothing is left to gain. */
function choose(a, b, c, ko, lv, last, rnd = Math.random) {
  const L = LEVELS[lv], s = c === B ? 1 : -1, all = legal(b, c, ko), best = a.moves[0]?.p ?? -1;
  if (!all.length || best < 0) return -1;
  const open = all.filter(p => { const o = a.own[p] * s; if (o > .85 && !play(b, p, c, ko).cap.length) return false; return o > -.92 || play(b, p, c, ko).cap.length; });
  if (!open.length || (last === -1 && a.own.every(o => Math.abs(o) > .75))) return -1;
  if (!L.sharp || (L.top && rnd() < L.top)) return best;
  if (rnd() < L.far) { const p = pick(b, c, L.cap, ko, rnd); if (open.includes(p)) return p; }
  const w = open.map(p => Math.pow(Math.max(a.pol[p], 1e-5), L.sharp)); let r = rnd() * w.reduce((x, y) => x + y, 0);
  for (let i = 0; i < open.length; i++) if ((r -= w[i]) <= 0) return open[i];
  return best;
}

/* What Black's move at index i cost, given the views before and after it. Two estimates must agree, so take the smaller. */
const sum = o => o.reduce((x, y) => x + y, 0);
const cost = (before, after) => Math.min(before.lead - after.lead, sum(before.own) - sum(after.own));

/* ---- Counting: stones on the board plus the empty points only one side reaches ---- */
function score(b, own, k) {
  const dead = [], n = b.slice(), who = new Int8Array(A);
  for (const g of groups(b)) { const m = g.s.reduce((t, p) => t + own[p], 0) / g.s.length; if ((g.c === B ? m : -m) < -.4) for (const p of g.s) { dead.push(p); n[p] = 0; } }
  const seen = new Uint8Array(A);
  for (let p = 0; p < A; p++) {
    if (n[p]) { who[p] = n[p]; continue; } if (seen[p]) continue;
    const q = [p], t = new Set(); seen[p] = 1;
    for (let i = 0; i < q.length; i++) for (const z of NB[q[i]]) if (n[z]) t.add(n[z]); else if (!seen[z]) { seen[z] = 1; q.push(z); }
    if (t.size === 1) for (const z of q) who[z] = [...t][0];
    /* Both sides reach here. If captured stones are lying in it, the engine's view decides each point; otherwise it is nobody's. */
    else if (q.some(z => b[z])) for (const z of q) who[z] = b[z] ? (b[z] === B ? W : B) : Math.abs(own[z]) > .4 ? (own[z] > 0 ? B : W) : 0;
  }
  const black = who.filter(v => v === B).length, white = who.filter(v => v === W).length;
  return { dead, who: [...who], black, white, lead: black - white - k };
}
const AREA = p => { const x = p % 9, y = (p / 9) | 0, v = y < 3 ? 'top' : y > 5 ? 'bottom' : '', h = x < 3 ? 'left' : x > 5 ? 'right' : ''; return v && h ? `${v} ${h}` : v || h ? `${v || h} side`.replace('top side', 'top').replace('bottom side', 'bottom') : 'center'; };
/* What changed between two outcomes, best (after the better move) and got (after the move played). */
function difference(b, best, got) {
  const lost = [], missed = []; const zone = {};
  for (const g of groups(b)) { const m = o => g.s.reduce((t, p) => t + o[p], 0) / g.s.length, x = m(best), y = m(got); if (g.c === B && x > .3 && y < -.3) lost.push(...g.s); if (g.c === W && x > .3 && y < -.3) missed.push(...g.s); }
  for (let p = 0; p < A; p++) { const d = best[p] - got[p]; if (d > .2) zone[AREA(p)] = (zone[AREA(p)] || 0) + d; }
  return { lost, missed, where: Object.entries(zone).sort((x, y) => y[1] - x[1])[0]?.[0] || '' };
}
root.Full = { area: AREA, cost, load, analyze, replay, choose, score, difference, LEVELS, komi };
})(typeof globalThis !== 'undefined' ? globalThis : self);
