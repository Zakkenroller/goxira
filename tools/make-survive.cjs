/* Makes the stage 2 problems (connect, cut, two eyes, false eyes, vital point) and adds them to site/problems.json.
   Stage 1 problems are left exactly as they are, because people's saved progress refers to them.
   node tools/make-survive.cjs [seed] [how many of each] */
require('../site/go.js'); const fs = require('fs'), G = globalThis.Go, { N, A, NB, group, groups, play, legal, pick, attack } = G;
let seed = +process.argv[2] || 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const WANT = +process.argv[3] || 22, any = a => a[(rnd() * a.length) | 0], flip = b => b.map(v => v && 3 - v), count = b => b.reduce((s, v) => s + (v > 0), 0);
const canon = (b, k) => { let m = null; for (let f = 0; f < 8; f++) { let s = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = f & 1 ? 8 - x : x, c = f & 2 ? 8 - y : y; if (f & 4) [a, c] = [c, a]; s += b[c * N + a]; } if (m === null || s < m) m = s; } return k + m; };

/* Which Black moves keep t and u linked (con) or apart (cut)? null when some move is too close to call. */
function link(b, k, t, u) {
  const me = k === 'con' ? 1 : 2, ok = [];
  if (groups(b).some(g => g.l.length < 2) || group(b, t).s.includes(u)) return null;
  if (k === 'con') { if (G.joins(b, t, u, -1, 1) < 0 && G.joins(b, t, u, -1, 3) < 0) return null; const w = G.severs(b, t, u, -1, 7); if (w < 0 || w === A) return null; }
  else { if (G.joins(b, t, u, -1, 3) < 0) return null; }
  for (const p of legal(b, 1)) {
    const near = G.between(b, t, u).includes(p), r = play(b, p, 1);
    if (r.cap.length) return null;
    if (k === 'con') {
      const quick = G.severs(r.b, t, u, r.ko, 5) < 0; if (quick) { if (group(r.b, p).l.length < 2) return null; ok.push(p); continue; }
      if (near && G.severs(r.b, t, u, r.ko, 7) < 0) return null;
    } else {
      if (!near) continue;
      const linked = G.joins(r.b, t, u, r.ko, 5) >= 0; if (linked) continue;
      if (G.joins(r.b, t, u, r.ko, 7) >= 0) return null;
      if (group(r.b, p).l.length < 2 || attack(r.b, p, r.ko, 24, 1) >= 0) return null;
      ok.push(p);
    }
  }
  return ok.length && ok.length < (k === 'con' ? 4 : 2) ? ok.sort((x, y) => x - y) : null;
}
/* A Black (eye) or White (kil) group in its room: exactly one Black move decides it, with no ko or seki. */
function vital(b, k, t) {
  const own = b[t], room = G.inside(b, t); if (room.length < 3 || room.length > 8) return null;
  if (groups(b, 3 - own).some(g => g.l.length < (g.s.some(s => room.includes(s)) ? 1 : 3))) return null;
  if (G.fate(b, t, 2, -1, room) !== (k === 'eye' ? 'dies' : 'lives') || G.fate(b, t, 1, -1, room) !== (k === 'eye' ? 'lives' : 'dies')) return null;
  const ok = []; for (const p of room) { if (b[p]) continue; const r = play(b, p, 1); if (!r) continue; const f = r.b[t] ? G.fate(r.b, t, 2, r.ko, room) : 'dies'; if (f === 'unclear') return null; if (f === (k === 'eye' ? 'lives' : 'dies')) ok.push(p); }
  return ok.length === 1 ? ok : null;
}
/* One real eye and one false eye that White can play in at once. */
function falseEye(b) {
  const e = G.eyes(b, 1); if (e.length !== 2 || e.filter(x => x.real).length !== 1 || e.filter(x => x.false).length !== 1) return null;
  const f = e.find(x => x.false).p, r = e.find(x => x.real).p, bad = p => { const x = p % N, y = (p / N) | 0, d = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [x + i, y + j]).filter(([i, j]) => i >= 0 && j >= 0 && i < N && j < N); return d.filter(([i, j]) => b[j * N + i] === 2).length >= (d.length < 4 ? 1 : 2); };
  if (!bad(f) || bad(r)) return null;
  const z = play(b, f, 2); if (!z || !z.cap.length || z.cap.length > 4 || group(z.b, f).l.length < 1) return null;
  if (group(b, NB[r][0]).l.length < 2 || groups(b, 2).some(g => g.l.length < 2)) return null;
  return [f];
}
const out = { con: [], cut: [], eye: [], fal: [], kil: [] }, seen = new Set();
const add = (k, b, ok, more, n) => { const c = canon(b, k); if (seen.has(c)) return; seen.add(c); out[k].push({ k, b: [...b].join(''), ok, ...more, n }); };

/* Connect and cut come from games the Atari Go players play against each other, with stones that do not matter removed. */
let t0 = Date.now();
while ((out.con.length < WANT * 3 || out.cut.length < WANT * 3) && Date.now() - t0 < 420e3) {
  let b = new Uint8Array(A), ko = -1, c = 1; const lv = 3 + (rnd() * 5 | 0), stop = 8 + (rnd() * 22 | 0);
  for (let i = 0; i < stop; i++) { const p = pick(b, c, lv, ko, rnd); if (p < 0) break; const r = play(b, p, c, ko); b = r.b; ko = r.ko; c = 3 - c; }
  for (const [k, w] of [['con', b], ['cut', flip(b)]]) {
    if (out[k].length >= WANT * 3) continue; const gs = groups(w, k === 'con' ? 1 : 2).filter(g => g.s.length < 6 && g.l.length > 1); if (gs.length < 2 || groups(w).some(g => g.l.length < 2)) continue;
    const x = any(gs), y = any(gs.filter(g => g !== x)); if (!y || !x.l.some(p => y.l.includes(p))) continue;
    const t = x.s[0], u = y.s[0], ok = link(w, k, t, u); if (!ok) continue;
    let q = w; const st = [...w.keys()].filter(p => w[p] && p !== t && p !== u).map(p => [rnd(), p]).sort((m, n) => m[0] - n[0]);
    for (const [, p] of st) { if (rnd() < .2) continue; const z = q.slice(); z[p] = 0; const o = link(z, k, t, u); if (o && o.join() === ok.join()) q = z; }
    if (count(q) > 16) continue;
    /* do not keep a problem whose rings sit on lone stones far from any fight */
    if (!NB[ok[0]].some(p => q[p] === 2) && k === 'con') continue;
    add(k, q, ok, { t, u }, count(q));
  }
}
console.log('con', out.con.length, 'cut', out.cut.length, Date.now() - t0);

/* Eye problems are built around a small room beside an edge, in a corner or in the open. */
t0 = Date.now();
while ((out.eye.length < WANT * 4 || out.kil.length < WANT * 4) && Date.now() - t0 < 240e3) {
  const size = 3 + (rnd() * 4 | 0), room = [any([0, 1, 9, 2, 3, 4, 10, 12, 13, 21, 22, 30, 31, 40])]; let g = 0;
  while (room.length < size && g++ < 60) { const p = any(NB[any(room)]); if (!room.includes(p)) room.push(p); }
  const b = new Uint8Array(A), wall = new Set(room.flatMap(p => NB[p]).filter(p => !room.includes(p)));
  for (const p of wall) b[p] = 1; for (const p of room) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = p % N + i, y = ((p / N) | 0) + j; if (x < 0 || y < 0 || x > 8 || y > 8) continue; const q = y * N + x; if (!b[q] && !room.includes(q) && rnd() < .75) b[q] = 1; }
  for (let i = 0; i < 2; i++) if (rnd() < .35) { const p = any(room); b[p] = rnd() < .75 ? 2 : 1; }
  const all = [...b.keys()].filter(p => b[p] === 1); for (const p of all) for (const n of NB[p]) if (!b[n] && !room.includes(n)) b[n] = 2;
  const own = groups(b, 1); if (own.length !== 1 || groups(b).some(g => !g.l.length)) continue;
  const t = own[0].s[0], k = rnd() < .5 ? 'eye' : 'kil'; if (out[k].length >= WANT * 4) continue;
  const w = k === 'eye' ? b : flip(b), n = count(w); if (n > 26 || groups(w, k === 'eye' ? 2 : 1).filter(g => !g.s.some(s => room.includes(s))).length > 2) continue;
  const ok = vital(w, k, t); if (!ok) continue;
  add(k, w, ok, { t }, G.inside(w, t).length * 10 + n / 10);
}
console.log('eye', out.eye.length, 'kil', out.kil.length, Date.now() - t0);

t0 = Date.now();
while (out.fal.length < WANT * 4 && Date.now() - t0 < 120e3) {
  const p = rnd() * A | 0, x = p % N, y = (p / N) | 0, x2 = x + (rnd() * 9 | 0) - 4, y2 = y + (rnd() * 9 | 0) - 4; if (x2 < 0 || y2 < 0 || x2 > 8 || y2 > 8) continue; const q = y2 * N + x2; if (p === q || NB[p].includes(q)) continue;
  const b = new Uint8Array(A); for (const e of [p, q]) for (const n of NB[e]) b[n] = 1; if (b[p] || b[q]) continue;
  for (let i = 0; i < 7; i++) if (rnd() < .8) { const s = any([...b.keys()].filter(z => b[z] === 1)), n = any(NB[s]); if (n !== p && n !== q) b[n] = 1; }
  for (const s of [...b.keys()].filter(z => b[z] === 1)) for (const n of NB[s]) if (!b[n] && n !== p && n !== q) b[n] = 2;
  if (groups(b).some(g => !g.l.length) || count(b) > 26 || groups(b, 1).length > 2 || groups(b, 2).length > 3) continue;
  const ok = falseEye(b); if (!ok) continue; add('fal', b, ok, { t: ok[0], u: G.eyes(b, 1).find(e => e.real).p }, count(b));
}
console.log('fal', out.fal.length, Date.now() - t0);

/* Turn or mirror each one at random, so they do not all sit in the same corner. */
const turned = q => { const f = rnd() * 8 | 0, m = p => { let x = p % N, y = (p / N) | 0; if (f & 1) x = 8 - x; if (f & 2) y = 8 - y; if (f & 4) [x, y] = [y, x]; return y * N + x; }, b = new Uint8Array(A); [...q.b].forEach((v, p) => { b[m(p)] = +v; }); return { ...q, b: [...b].join(''), ok: q.ok.map(m).sort((x, y) => x - y), t: m(q.t), ...(q.u === undefined ? {} : { u: m(q.u) }) }; };
const file = __dirname + '/../site/problems.json', old = JSON.parse(fs.readFileSync(file)).filter(q => !out[q.k]), all = [];
for (const k in out) { const size = q => [...q.b].filter(v => +v).length, v = out[k].sort((a, b) => size(a) - size(b)).slice(0, Math.max(WANT, Math.ceil(out[k].length * .6))).sort((a, b) => a.n - b.n), m = Math.min(WANT, v.length); for (let i = 0; i < m; i++) { const { n, ...q } = v[Math.floor(i * v.length / m)]; all.push({ id: k + (i + 1), ...turned(q) }); } }
fs.writeFileSync(file, '[\n' + [...old, ...all].map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
for (const k in out) for (const o of all.filter(q => q.k === k).filter((_, i) => i % 6 === 2).slice(0, 4)) { console.log(o.id, o.ok.map(G.name) + '', 'rings', [o.t, o.u].filter(p => p >= 0).map(G.name) + ''); for (let y = 0; y < 9; y++) console.log('  ' + [...o.b.slice(y * 9, y * 9 + 9)].map((v, x) => o.ok.includes(y * 9 + x) ? '*' : '.XO'[v]).join(' ')); }
