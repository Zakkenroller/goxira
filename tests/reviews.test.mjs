/* Picking the mistakes to review, and White's replies to wrong answers. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import '../site/go.js';
const G = globalThis.Go, { B, W } = G, read = f => fs.readFileSync(new URL('../site/' + f, import.meta.url), 'utf8');
let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const start = () => { const b = new Uint8Array(81); b[39] = 2; b[40] = 1; b[48] = 1; b[49] = 2; return b; };

test('an Atari Go game gives at most three different mistakes, oldest first, each with a better move', () => {
  const seen = [0, 0, 0, 0];
  for (let g = 0; g < 120; g++) {
    let b = start(), ko = -1, won = false; const seq = [], lv = 1 + g % 6;
    for (let i = 0; i < 100; i++) {
      const p = G.pick(b, B, lv, ko, rnd); if (p < 0) break; const r = G.play(b, p, B, ko); seq.push({ b, ko, p }); b = r.b; ko = r.ko; if (r.cap.length) { won = true; break; }
      const w = G.pick(b, W, lv, ko, rnd); if (w < 0) break; const z = G.play(b, w, W, ko); b = z.b; ko = z.ko; if (z.cap.length) break;
    }
    const t = G.turningPoints(seq, won); seen[t.length]++; assert.ok(t.length < 4);
    t.forEach((x, n) => { assert.ok(!n || x.i > t[n - 1].i); assert.ok(x.ok.length && !x.ok.includes(x.played)); assert.ok(!won || x.kind === 'missed'); });
    const missed = t.filter(x => x.kind === 'missed').flatMap(x => x.ring); assert.equal(new Set(missed).size, missed.length, 'the same stones are not brought up twice');
  }
  assert.ok(seen[1] && seen[2] && seen[3]);
});
test('every wrong double atari gets a legal reply that works', () => {
  const src = read('app.js').match(/function undouble\([\s\S]*?\n}\n/)[0], undouble = new Function('G', 'B', 'W', 'name', 'plural', 'some', src + 'return undouble')(G, B, W, G.name, (n, w) => `${n} ${w}`, (n, w) => `${n} ${w}`);
  let silent = 0, n = 0;
  for (const q of JSON.parse(read('problems.json')).filter(q => q.k === 'dbl')) { const b = Uint8Array.from(q.b, Number); for (const p of G.legal(b, B)) { if (q.ok.includes(p)) continue; n++; const r = G.play(b, p, B), [w, text] = undouble(r.b, r.ko, q.ok[0]); assert.ok(text); if (w < 0) silent++; else assert.ok(G.play(r.b, w, W, r.ko), q.id); } }
  assert.ok(silent < n / 50, `${silent} of ${n} have no reply to show`);
});
test('rescue finds the move that gets a stone out of atari', () => {
  const mk = (...r) => Uint8Array.from(r.join(''), c => '.XO'.indexOf(c)), E = '.........', b = mk(E, E, E, '....X....', '...XO....', '....X....', E, E, E), x = G.rescue(b, 40);
  assert.equal(x.p, 41); assert.ok(x.safe); assert.equal(G.rescue(mk('OX.......', '.X.......', 'XX.......', E, E, E, E, E, E), 0), null);
});
