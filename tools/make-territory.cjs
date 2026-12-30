/* Makes the stage 3 questions from games the engine played against itself (tools/self-play.js) and adds them to site/problems.json.
   Problems already in the file stay as they are. node tools/make-territory.cjs self-play.json [seed] */
require('../site/go.js'); const fs = require('fs'); global.document = { baseURI: 'http://x/' }; require('../site/full.js');
const G = globalThis.Go, F = globalThis.Full, { N, A, NB, groups, group, play } = G, games = JSON.parse(fs.readFileSync(process.argv[2]));
let seed = +process.argv[3] || 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, any = a => a[(rnd() * a.length) | 0], shuffle = a => a.map(v => [rnd(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const WANT = 20, zero = new Array(A).fill(0), str = b => [...b].join(''), flip = b => Uint8Array.from(b, v => v && 3 - v);
/* the finished board with captured stones lifted off; null unless the engine is sure about every stone */
function clean(g) { const b = Uint8Array.from(g.end, Number); for (const h of groups(b)) { const m = h.s.reduce((t, p) => t + g.own[p], 0) / h.s.length * (h.c === 1 ? 1 : -1); if (Math.abs(m) < .75) return null; if (m < 0) for (const p of h.s) b[p] = 0; } return groups(b).some(h => h.l.length < 2) ? null : b; }
/* colours the empty regions touch: 1, 2, or 0 for both */
const owner = b => F.score(b, zero, 0).who;
const ends = games.map(clean).filter(Boolean).flatMap(b => [b, flip(b)]), out = { ter: [], ded: [], cnt: [], ctl: [], end: [] }, used = new Set();
const add = (k, q) => { const c = k + q.b + (q.t ?? ''); if (used.has(c)) return false; used.add(c); out[k].push(q); return true; };
/* whose point: a third of each answer */
{ const pool = [[], [], []]; for (const b of ends) { const w = owner(b), e = [...b.keys()].filter(p => !b[p]); for (const a of [1, 2, 0]) { const L = e.filter(p => w[p] === a && (a === 0 || !NB[p].every(n => b[n]))); if (L.length) pool[a].push({ b: str(b), t: any(L), a: [2, 0, 1][a] }); } } const once = new Set(), key = q => [q.b, str(flip([...q.b].map(Number)))].sort()[0]; const s = pool.map(shuffle); for (let i = 0; out.ter.length < WANT && i < 60; i++) { const L = s[[1, 2, 0][i % 3]]; let q; while ((q = L.pop()) && once.has(key(q)) && L.length > 5); if (q) { once.add(key(q)); add('ter', q); } } }
/* who is ahead: a margin you can see, easier ones first */
{ const L = shuffle(ends.map(b => { const s = F.score(b, zero, 0); return { b: str(b), t: -1, a: s.lead > 0 ? 0 : 1, m: Math.abs(s.lead) }; }).filter(q => q.m >= 3 && q.m <= 30)); for (const a of [0, 1]) for (const q of L.filter(q => q.a === a)) { const k = [q.b, str(flip([...q.b].map(Number)))].sort()[0]; if (used.has(k) || out.cnt.filter(z => z.a === a).length >= WANT / 2) continue; used.add(k); add('cnt', q); } out.cnt.sort((x, y) => y.m - x.m).forEach(q => delete q.m); }
/* who controls it, in the middle of a game. Tested by play (tools/self-play.js, control): a point is Black's when Black keeps it
   even if White plays there first, and not settled when whoever plays there first gets it. */
{ const L = JSON.parse(fs.readFileSync(process.argv[2].replace('self-play', 'control'))), s = [0, 1, 2].map(a => shuffle(L.filter(q => q.a === a))), per = {}; for (let i = 0; out.ctl.length < WANT && i < 90; i++) { const q = s[i % 3].pop(); if (q && (per[q.b] = (per[q.b] || 0) + 1) < 3) add('ctl', q); } }
/* keep playing or pass */
{ const sealed = b => { const w = owner(b), e = [...b.keys()].filter(p => !b[p]); return groups(b).every(h => h.l.length > 1) && e.every(p => w[p] || !NB[p].some(n => !b[n])); };
  /* the point must sit in an open border, not in a fight inside someone's area */
  const gap = (b, p) => { const L = [p], c = new Set(); for (let i = 0; i < L.length; i++) for (const n of NB[L[i]]) if (b[n]) c.add(b[n]); else if (!L.includes(n)) L.push(n); return c.size > 1 && L.length > 1; };
  const go = [], stop = []; for (const g of games) for (const l of g.late) { const b = Uint8Array.from(l.b, Number); if (l.gain >= 3 && l.gain < 25 && l.best[0] >= 0 && gap(b, l.best[0])) go.push({ b: l.b, t: -1, a: 0, ok: [l.best[0]], gain: Math.round(l.gain) }); } for (const b of ends) if (sealed(b)) stop.push({ b: str(b), t: -1, a: 1 });
  const x = shuffle(go), y = shuffle(stop), seen = new Set(); for (let i = 0; i < 60 && out.end.length < WANT; i++) { const q = (i % 2 ? y : x).pop(); if (q) add('end', q); } }
/* dead or alive: small walled-in groups, settled by the life-and-death solver whoever moves first */
{ const pool = [[], []]; let tries = 0; while ((pool[0].length < 30 || pool[1].length < 30) && tries++ < 4e5) {
    const size = 1 + (rnd() * 6 | 0), room = [rnd() * A | 0]; let g = 0; while (room.length < size && g++ < 60) { const p = any(NB[any(room)]); if (!room.includes(p)) room.push(p); } if (rnd() < .5) { const p = rnd() * A | 0; if (!room.includes(p) && !NB[p].some(n => room.includes(n))) room.push(p); }
    const b = new Uint8Array(A); for (const p of room) for (const n of NB[p]) if (!room.includes(n)) b[n] = 1; for (const p of room) for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = p % N + i, y = ((p / N) | 0) + j, q = y * N + x; if (x >= 0 && y >= 0 && x < 9 && y < 9 && !b[q] && !room.includes(q) && rnd() < .8) b[q] = 1; } for (const p of room) if (rnd() < .2) b[p] = 2;
    for (const p of [...b.keys()].filter(p => b[p] === 1)) for (const n of NB[p]) if (!b[n] && !room.includes(n)) b[n] = 2;
    const own = groups(b, 1); if (own.length !== 1 || groups(b).some(h => !h.l.length) || str(b).replace(/0/g, '').length > 24) continue; const t = own[0].s[0]; if (group(b, t).l.length < 1 || own[0].s.length < 4) continue; const R = G.inside(b, t); if (R.length > 8 || groups(b, 2).filter(h => !h.s.some(s => R.includes(s))).some(h => h.l.length < 3)) continue;
    const a = G.settled(b, t) ? 0 : G.fate(b, t, 1, -1, R) === 'dies' ? 1 : -1; if (a < 0 || pool[a].length > 40) continue; const c = rnd() < .5 ? b : flip(b); pool[a].push({ b: str(c), t, a }); }
  for (const a of [0, 1]) for (const q of shuffle(pool[a]).slice(0, WANT / 2)) add('ded', q); out.ded = shuffle(out.ded); }
/* no pattern in the answers: shuffle, and for counting only among neighbours, so it still goes from easy to hard */
for (const k of ['ter', 'ctl', 'end']) out[k] = shuffle(out[k]); { const c = out.cnt; out.cnt = []; while (c.length) out.cnt.push(...shuffle(c.splice(0, 5))); }
const file = __dirname + '/../site/problems.json', old = JSON.parse(fs.readFileSync(file)).filter(q => !out[q.k]), all = [];
for (const k in out) out[k].forEach((q, i) => all.push({ id: k + (i + 1), k, ...q }));
fs.writeFileSync(file, '[\n' + [...old, ...all].map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
console.log('finished boards', ends.length / 2, 'of', games.length, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length + ' ' + JSON.stringify(v.reduce((o, q) => (o[q.a] = (o[q.a] || 0) + 1, o), {}))])));
if (process.argv[4]) for (const k in out) for (const q of out[k].slice(0, +process.argv[4])) { console.log(k, 'answer', q.a, q.t >= 0 ? G.name(q.t) : '', q.ok ? G.name(q.ok[0]) + ' gain ' + q.gain : ''); for (let y = 0; y < 9; y++) console.log('  ' + [...q.b.slice(y * 9, y * 9 + 9)].map((v, x) => y * 9 + x === q.t && !+v ? '?' : '.XO'[v]).join(' ')); }
