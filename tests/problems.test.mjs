/* Every practice problem: a legal position where exactly the listed answers work.
   The lesson boards written into app.js are pulled out and held to the same standard. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import '../site/go.js';
const G = globalThis.Go, read = f => fs.readFileSync(new URL('../site/' + f, import.meta.url), 'utf8'), P = JSON.parse(read('problems.json'));
const src = read('app.js'), at = s => (9 - +s[1]) * 9 + 'ABCDEFGHJ'.indexOf(s[0]), E = '.........';
const IDEAS = new Function('mk', 'E', src.match(/const IDEAS = (\[[\s\S]*?\n[^\n]*\}\]);/)[0] + 'return IDEAS')((...r) => r.join(''), E);
for (const i of IDEAS) (i.steps || []).forEach((s, n) => { const b = [...s.b].map(c => '.XO'.indexOf(c)).join(''); P.push({ id: `${i.k} lesson ${n + 1}`, k: i.k, b, t: at(s.t), u: s.u && at(s.u), ok: i.k === 'lib' ? G.group(Uint8Array.from(b, Number), at(s.t)).l.sort((x, y) => x - y) : s.ok.map(at), lesson: 1 }); });

/* A second opinion on life and death that shares no code with the solver: plain search, alive means it cannot be taken
   even when its owner always passes from there on. Kos are left out by refusing instant retakes. */
function alive(b, t, turn, room, ko, passed, seen) {
  if (!b[t]) return false; const own = b[t], key = turn + ' ' + ko + ' ' + passed + b.join(''); if (seen.has(key)) return seen.get(key);
  if (turn !== own && !takeable(b, t, room, new Map())) { seen.set(key, true); return true; } seen.set(key, turn !== own);
  let z = turn !== own; for (const p of room) { if (b[p]) continue; const r = G.play(b, p, turn, ko); if (r && alive(r.b, t, 3 - turn, room, r.ko, false, seen) === (turn === own)) { z = turn === own; break; } }
  if (z !== (turn === own) && !passed && alive(b, t, 3 - turn, room, -1, true, seen) === (turn === own)) z = turn === own;
  seen.set(key, z); return z;
}
function takeable(b, t, room, seen) { const k = b.join(''); if (seen.has(k)) return seen.get(k); seen.set(k, false); let z = false; for (const p of room) { if (b[p]) continue; const r = G.play(b, p, 3 - b[t]); if (r && (!r.b[t] || takeable(r.b, t, room, seen))) { z = true; break; } } seen.set(k, z); return z; }

for (const q of P) test(q.id, () => {
  const b = Uint8Array.from(q.b, Number), ok = [...q.ok].sort((x, y) => x - y); assert.ok(b.length === 81 && G.groups(b).every(g => g.l.length));
  const mine = p => { const r = G.play(b, p, 1); return [r.b, r.ko]; }, legal = G.legal(b, 1);
  if (q.k === 'lib') return assert.deepEqual(G.group(b, q.t).l.sort((x, y) => x - y), ok);
  if (q.k === 'dbl') return assert.ok(ok.every(p => G.groups(mine(p)[0], 2).filter(g => g.l.length === 1).length > 1));
  if (q.k === 'con' || q.k === 'cut') {
    assert.equal(b[q.t], b[q.u]); assert.ok(!G.group(b, q.t).s.includes(q.u));
    /* White may answer anywhere on the board, not only nearby */
    const linked = p => { const [z, ko] = mine(p); return q.k === 'con' ? G.group(z, q.t).s.includes(q.u) || [-1, ...G.legal(z, 2, ko)].every(w => { const y = w < 0 ? { b: z, ko: -1 } : G.play(z, w, 2, ko); return y.b[q.t] && y.b[q.u] && (G.group(y.b, q.t).s.includes(q.u) || G.joins(y.b, q.t, q.u, y.ko, 5) >= 0); }) : G.joins(z, q.t, q.u, ko, 5) >= 0; };
    const near = G.between(b, q.t, q.u); assert.deepEqual(legal.filter(p => (near.includes(p) || ok.includes(p)) && linked(p) === (q.k === 'con')), ok); return;
  }
  if (q.k === 'eye' || q.k === 'kil') {
    const room = G.inside(b, q.t); assert.ok(room.length < 9); const works = p => { const [z, ko] = mine(p); return alive(z, q.t, 2, room, ko, false, new Map()) === (q.k === 'eye'); };
    assert.deepEqual(legal.filter(p => room.includes(p)).filter(works), ok); assert.equal(alive(b, q.t, 2, room, -1, false, new Map()), q.k === 'kil', 'it matters who plays first'); return;
  }
  if (q.k === 'fal') { const e = G.eyes(b, 1); assert.deepEqual(e.filter(x => x.false).map(x => x.p), ok); assert.deepEqual(e.filter(x => x.real).map(x => x.p), [q.u]); assert.ok(G.play(b, ok[0], 2).cap.length); assert.equal(G.play(b, q.u, 2), null); return; }
  const works = p => { const r = G.play(b, p, 1); return q.k === 'cap' ? r.cap.length > 0 : q.k === 'esc' ? G.group(r.b, q.t).l.length > 1 && G.attack(r.b, q.t, r.ko, 40, 2) < 0 : G.defend(r.b, q.t, r.ko, 40, 1) < 0; };
  if (q.lesson) return assert.ok(ok.every(works));
  assert.deepEqual(legal.filter(works), ok);
});
