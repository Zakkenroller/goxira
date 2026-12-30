/* Paste into the browser console on the Goxira page (or run it with Playwright) to make material for the Territory lessons.
   The engine plays itself, then looks hard at finished boards and at positions in the middle. Collect window.OUT as JSON. */
async (want = 90, seed = 1) => {
  const F = Full, out = window.OUT = []; await F.load(() => {});
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  while (out.length < want) {
    const mv = [], lv = 5 + out.length % 4, mid = 14 + (rnd() * 24 | 0); let view = null;
    for (let i = 0; i < 110; i++) {
      const st = F.replay(mv), a = await F.analyze(mv, 16, .5);
      if (i === mid) { const x = await F.analyze(mv, 400, .5); view = { b: [...st.b].join(''), own: x.own.map(v => +v.toFixed(2)) }; }
      const p = F.choose(a, st.b, i % 2 ? 2 : 1, st.ko, lv, mv.at(-1) ?? 0, rnd); mv.push(p); if (p < 0 && mv.at(-2) === -1) break;
    }
    if (mv.at(-1) !== -1 || mv.at(-2) !== -1) continue;
    /* the last Black turns: is there still something to gain by not passing? */
    const late = [], n = mv.length - 2;
    for (let i = n - (n % 2); i >= Math.max(0, n - 12); i -= 2) { const pre = mv.slice(0, i), x = await F.analyze(pre, 120, .5), y = await F.analyze([...pre, -1], 120, .5); late.push({ b: [...F.replay(pre).b].join(''), gain: +F.cost(x, y).toFixed(1), best: x.moves.slice(0, 3).map(m => m.p) }); }
    const end = F.replay(mv), own = (await F.analyze(mv, 300, .5)).own;
    out.push({ end: [...end.b].join(''), own: own.map(v => +v.toFixed(2)), view, late });
  }
  window.DONE = 1; return out;
}

/* Second step, for "Who controls it". Give it the first step's games; it returns points whose owner was tested by play. */
const control = async games => {
  const F = Full, G = Go, out = window.OUT = [], seq = (b, turn) => { const X = [], O = []; b.forEach((v, p) => v && (v === 1 ? X : O).push(p)); const m = []; for (let i = 0; i < Math.max(X.length, O.length); i++) m.push(X[i] ?? -1, O[i] ?? -1); m.push(-1, -1); if (turn === 2) m.push(-1); return m; };
  await F.load(() => {}); const pick = L => L[(Math.random() * L.length) | 0];
  for (const g of games) for (const f of [0, 1]) {
    if (!g.view) continue; const b = Uint8Array.from(g.view.b, v => +v && (f ? 3 - v : +v)), own = g.view.own.map(v => f ? -v : v), roomy = p => !b[p] && G.NB[p].filter(n => !b[n]).length > 1;
    const own2 = async (t, c) => { const a = await F.analyze([...seq(b, c), t], 200, .5); return a.own; };
    const all = [...b.keys()].filter(roomy), code = o => o.map(v => v > .8 ? 'B' : v > .5 ? 'b' : v < -.8 ? 'W' : v < -.5 ? 'w' : '.').join('');
    const mine = all.filter(p => own[p] > .85), open = all.filter(p => Math.abs(own[p]) < .35);
    if (mine.length) { const t = pick(mine), o = await own2(t, 2); if (o[t] > .7) out.push({ b: [...b].join(''), t, a: f, own: code(own), flip: f }); }
    if (open.length && !f) { const t = pick(open), x = await own2(t, 1), y = await own2(t, 2); if (x[t] > .5 && y[t] < -.5) out.push({ b: [...b].join(''), t, a: 2, own: code(own) }); }
  }
  /* boards were turned so the tested side was Black; turn half of them back */
  for (const q of out) if (q.flip) { q.b = [...q.b].map(v => +v && 3 - v).join(''); q.own = [...q.own].map(c => ({ B: 'W', b: 'w', W: 'B', w: 'b' }[c] || c)).join(''); }
  for (const q of out) delete q.flip; window.DONE = 1; return out;
};
