/* The coach may only say things that are true of the board in front of it. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import '../site/go.js';
globalThis.document = { baseURI: 'http://localhost/' }; await import('../site/full.js'); await import('../site/coach.js');
const G = globalThis.Go, C = globalThis.Coach, E = '.........', mk = (...r) => Uint8Array.from(r.join(''), c => '.XO'.indexOf(c)), at = s => (9 - +s[1]) * 9 + 'ABCDEFGHJ'.indexOf(s[0]);
const view = (p, own = 0) => ({ own: new Array(81).fill(own), lead: 0, moves: p.map((m, i) => ({ p: at(m), lead: -i * .2, visits: 20, pv: [m] })) });
let seed = 9; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test('names a capture, a rescue, a cut, a connection and a double atari', () => {
  const kind = (b, p) => C.deed(b, -1, at(p))?.kind;
  assert.equal(kind(mk(E, E, E, '....X....', '...XO....', '....X....', E, E, E), 'F5'), 'capture');
  assert.equal(kind(mk(E, E, E, '....O....', '...OX....', '....O....', E, E, E), 'F5'), 'save');
  assert.equal(kind(mk(E, E, E, E, '...O.....', '...XO....', '....X....', E, E), 'E5'), 'cut');
  assert.equal(kind(mk(E, E, E, E, '...X.....', '...OX....', E, E, E), 'E5'), 'connect');
  for (const q of JSON.parse(fs.readFileSync(new URL('../site/problems.json', import.meta.url))).filter(q => q.k === 'dbl')) assert.equal(C.deed(Uint8Array.from(q.b, Number), -1, q.ok[0]).kind, 'double', q.id);
});
test('shapes are really there', () => {
  assert.ok(C.emptyTriangle(mk(E, E, E, E, '...XX....', '...X.....', E, E, E), at('D5'))); assert.equal(C.emptyTriangle(mk(E, E, E, E, '...XX....', '...XO....', E, E, E), at('D5')), null);
  assert.equal(C.tigersMouth(mk(E, E, E, '....X....', '...X.....', '....X....', E, E, E), at('E6')), at('E5'));
  assert.ok(C.bamboo(mk(E, E, E, E, '...X.X...', '...X.X...', E, E, E), at('D5'))); assert.equal(C.bamboo(mk(E, E, E, E, '...X.X...', '...XOX...', E, E, E), at('D5')), null);
});
test('three stones in an empty triangle have fewer liberties than three in a line, as the coach says', () => {
  assert.ok(G.group(mk(E, E, E, E, '...XX....', '...X.....', E, E, E), at('D5')).l.length < G.group(mk(E, E, E, E, '...XXX...', E, E, E, E), at('D5')).l.length);
});
test('explains self-atari, stones left in atari and a missed capture first', () => {
  const y = view(['A1']), k = (b, p, x) => C.blame(b, -1, at(p), view(x), y, 20);
  assert.match(k(mk(E, E, E, '....O....', '...O.....', '....O....', E, E, E), 'E5', ['G7']).text, /capture that stone at F5/);
  assert.equal(k(mk(E, E, E, '....O....', '...OX....', '....O....', E, E, E), 'A9', ['F5']).kind, 'atari');
  assert.equal(k(mk(E, E, E, '....X....', '...XO....', '....X....', E, E, E), 'A9', ['F5']).kind, 'missed');
});
test('whatever the position, the coach names real points and never breaks', () => {
  const said = new Set();
  for (let g = 0; g < 150; g++) {
    let b = new Uint8Array(81), ko = -1; const mv = [];
    for (let i = 0; i < 40; i++) {
      const c = i % 2 ? 2 : 1, all = G.legal(b, c, ko); if (!all.length) break; const p = rnd() < .4 ? all[(rnd() * all.length) | 0] : G.pick(b, c, 1 + g % 6, ko, rnd); if (p < 0) break;
      if (c === 1) {
        const q = all[(rnd() * all.length) | 0], own = Array.from({ length: 81 }, () => rnd() * 2 - 1), x = { own, moves: [q, p].map(m => ({ p: m, visits: 9, lead: 1 })) }, r = G.play(b, p, 1, ko), w = G.legal(r.b, 2, r.ko), y = { own: own.map(v => v - .6), moves: w.length ? [{ p: w[(rnd() * w.length) | 0] }] : [] };
        const z = C.blame(b, ko, p, x, y, i); said.add(z.kind); assert.ok(z.text.length > 10 && !/undefined|NaN/.test(z.text)); assert.ok(z.ring.every(s => r.b[s] || b[s]));
        const at2 = z.kind === 'now' && z.text.match(/at ([A-J]\d)/); if (at2) assert.ok(G.play(r.b, at(at2[1]), 2, r.ko).cap.length);
        const praise = C.praise(b, ko, p, { moves: [{ p }] }, 0); if (/captured/.test(praise)) assert.ok(r.cap.length); if (praise) said.add('praise');
        assert.ok(C.hint(b, ko, x) && C.best(b, ko, x).at.length);
      }
      const r = G.play(b, p, c, ko); b = r.b; ko = r.ko; mv.push(p);
    }
  }
  for (const k of ['now', 'atari', 'missed', 'dies', 'bigger', 'praise']) assert.ok(said.has(k), k);
});
