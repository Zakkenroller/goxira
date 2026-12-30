/* Every practice problem: legal position, and exactly the listed answers work. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import '../site/go.js';
const G = globalThis.Go, P = JSON.parse(fs.readFileSync(new URL('../site/problems.json', import.meta.url)));
for (const q of P) test(q.id, () => {
  const b = Uint8Array.from(q.b, Number); assert.ok(b.length === 81 && G.groups(b).every(g => g.l.length));
  if (q.k === 'lib') return assert.deepEqual(G.group(b, q.t).l.sort((x, y) => x - y), q.ok);
  if (q.k === 'dbl') return assert.ok(q.ok.every(p => G.groups(G.play(b, p, 1).b, 2).filter(g => g.l.length === 1).length > 1));
  const works = p => { const r = G.play(b, p, 1); return q.k === 'cap' ? r.cap.length > 0 : q.k === 'esc' ? G.group(r.b, q.t).l.length > 1 && G.attack(r.b, q.t, r.ko, 40, 2) < 0 : G.defend(r.b, q.t, r.ko, 40, 1) < 0; };
  assert.deepEqual(G.legal(b, 1).filter(works), [...q.ok].sort((x, y) => x - y));
});
