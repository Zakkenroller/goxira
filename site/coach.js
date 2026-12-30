/* What Goxira says about a move during a full game. Every sentence rests on something checked here:
   the rules, the capture and cutting solvers in go.js, or the engine's before and after views (x and y). */
(function (root) {
const G = root.Go, F = root.Full, { N, A, B, W, NB, name, group, groups, play } = G;
const some = (n, w) => n === 1 ? `a ${w}` : `${n} ${w}s`, mean = (g, own) => g.s.reduce((t, p) => t + own[p], 0) / g.s.length;
const place = p => { const a = F.area(p); return a === 'center' ? 'in the center' : a === 'top' || a === 'bottom' ? `at the ${a}` : a.endsWith('side') ? `on the ${a}` : `in the ${a}`; };

/* ---- Shapes that involve the stone at p ---- */
function emptyTriangle(b, p) {
  const c = b[p], x = p % N, y = (p / N) | 0;
  for (const i of [-1, 1]) for (const j of [-1, 1]) { if (x + i < 0 || x + i > 8 || y + j < 0 || y + j > 8) continue; const q = [p, y * N + x + i, (y + j) * N + x, (y + j) * N + x + i]; if (q.filter(z => b[z] === c).length === 3 && q.some(z => !b[z])) return q.filter(z => b[z] === c); }
  return null;
}
/* An empty point with your stones on three sides: a stone played there has one liberty, so it can be taken. */
function tigersMouth(b, p) { const c = b[p]; return NB[p].find(e => !b[e] && NB[e].length === 4 && NB[e].filter(z => b[z] === c).length === 3 && NB[e].some(z => !b[z])) ?? -1; }
function bamboo(b, p) {
  const c = b[p], x = p % N, y = (p / N) | 0, at = (i, j) => x + i < 0 || x + i > 8 || y + j < 0 || y + j > 8 ? -1 : (y + j) * N + x + i;
  for (const [i, j] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) for (const s of [-1, 1]) {
    const [u, v] = i ? [0, s] : [s, 0], far = at(i, j), side = at(u, v), farSide = at(i + u, j + v), g1 = at(i / 2, j / 2), g2 = at(i / 2 + u, j / 2 + v);
    if ([far, side, farSide].every(z => z >= 0 && b[z] === c) && !b[g1] && !b[g2]) return [p, far, side, farSide];
  }
  return null;
}
const pairs = l => l.flatMap((g, i) => l.slice(i + 1).map(h => [g, h]));
/* What playing c at p does, most important first: {kind, ring, n}. null when it is nothing with a name. */
function deed(b, ko, p, c = B) {
  const r = p < 0 ? null : play(b, p, c, ko); if (!r) return null;
  const foe = 3 - c, mine = groups(b, c), hers = groups(b, foe), now = group(r.b, p);
  if (r.cap.length) return { kind: 'capture', n: r.cap.length, ring: r.cap };
  const saved = mine.filter(g => g.l.length === 1 && r.b[g.s[0]] === c && group(r.b, g.s[0]).l.length > 1); if (saved.length) return { kind: 'save', ring: saved.flatMap(g => g.s) };
  const hit = groups(r.b, foe).filter(g => g.l.length === 1 && play(r.b, g.l[0], c) && !hers.some(h => h.l.length === 1 && h.s[0] === g.s[0]));
  if (now.l.length > 1 && hit.length > 1) return { kind: 'double', ring: hit.flatMap(g => g.s) };
  const near = l => l.filter(g => g.l.includes(p));
  if (now.l.length > 1) {
    for (const [g, h] of pairs(near(hers))) if (G.joins(b, g.s[0], h.s[0], ko, 3) >= 0 && G.joins(r.b, g.s[0], h.s[0], r.ko, 5) < 0 && G.attack(r.b, p, r.ko, 24, 1) < 0) return { kind: 'cut', ring: [...g.s, ...h.s] };
    for (const [g, h] of pairs(near(mine))) if (G.severs(b, g.s[0], h.s[0], ko, 5) >= 0) return { kind: 'connect', ring: [...g.s, ...h.s] };
  }
  if (now.l.length > 1 && hit.length) return { kind: 'atari', n: hit[0].s.length, ring: hit[0].s };
  const bj = bamboo(r.b, p); if (bj && G.severs(r.b, bj[0], bj[1], r.ko, 5) < 0 && !group(b, bj[2]).s.includes(bj[1])) return { kind: 'bamboo', ring: bj };
  const tm = tigersMouth(r.b, p); if (tm >= 0) return { kind: 'tiger', at: tm, ring: NB[tm].filter(z => r.b[z] === c) };
  return null;
}
const PRAISE = {
  capture: d => `You captured ${some(d.n, 'stone')}.`, save: () => 'You got out of atari.', double: () => "That's a double atari.", cut: () => "You cut White's stones apart.",
  connect: () => 'You connected your stones before White could cut them.', atari: d => `You put ${some(d.n, 'white stone')} in atari.`, bamboo: () => "That's a bamboo joint. White can't cut it.", tiger: d => `That's a tiger's mouth. If White plays ${name(d.at)}, you can capture it.` };
const HINT = {
  capture: w => `You can capture something ${w}.`, save: w => `You have stones in atari ${w}. You can save them.`, double: w => `There's a double atari ${w}.`, cut: w => `You can cut White apart ${w}.`,
  connect: w => `White can cut your stones apart ${w}. Connect them first.`, atari: w => `There's a good atari ${w}.` };

const DOES = {
  capture: d => `It captures ${some(d.n, 'stone')}.`, save: () => 'It gets your stones out of atari.', double: () => "It's a double atari.", cut: () => "It cuts White's stones apart.",
  connect: () => 'It connects your stones before White can cut them.', atari: d => `It puts ${some(d.n, 'white stone')} in atari.`, bamboo: () => "It makes a bamboo joint, which White can't cut.", tiger: d => `It makes a tiger's mouth, so you can capture White at ${name(d.at)}.` };
/* A remark for a good move, or ''. */
function praise(b, ko, p, x, c) {
  if (p < 0 || c > 1.5 || !x.moves.slice(0, 4).some(m => m.p === p)) return '';
  const d = deed(b, ko, p); return d ? 'Good move. ' + PRAISE[d.kind](d) : '';
}
/* First hint: where to look and what for. */
function hint(b, ko, x) {
  const p = x.moves[0]?.p ?? -1; if (p < 0) return "There's nothing worth playing. You can pass.";
  const d = deed(b, ko, p), w = place(p); return d && HINT[d.kind] ? HINT[d.kind](w) : `The biggest move is ${w}.`;
}
/* Second hint: the engine's pick, and others about as good. */
function best(b, ko, x) {
  const top = x.moves[0]; if (!top || top.p < 0) return { at: [], text: "There's nothing worth playing. You can pass." };
  const at = x.moves.filter((m, i) => m.p >= 0 && (!i || (m.visits >= 5 && top.lead - m.lead < 1))).slice(0, 3).map(m => m.p);
  const d = deed(b, ko, at[0]); return { at, text: `The engine likes ${name(at[0])}.${d ? ' ' + DOES[d.kind](d) : ''}${at.length > 1 ? ` ${at.slice(1).map(name).join(' and ')} ${at.length > 2 ? 'are' : 'is'} about as good.` : ''}` };
}

/* Why Black's move at p was a mistake: {text, ring, kind, triangle}. n is how many moves came before it. */
function blame(b, ko, p, x, y, n) {
  if (p < 0) return { kind: 'pass', text: `There's still something to play for ${place(x.moves[0].p)}.`, ring: [] };
  const r = play(b, p, B, ko), me = group(r.b, p), w = y.moves[0]?.p ?? -1, takes = (g, z) => g.l.length === 1 && play(z, g.l[0], W, r.ko);
  const out = why(); const t = !r.cap.length && me.l.length > 1 && !['now', 'atari', 'missed', 'dies'].includes(out.kind) && emptyTriangle(r.b, p);
  return { ...out, triangle: !!t };
  function why() {
    if (takes(me, r.b)) return { kind: 'now', text: me.s.length === 1 ? `White can capture that stone at ${name(me.l[0])}.` : `White can capture ${me.s.length} of your stones at ${name(me.l[0])}.`, ring: me.s };
    const hot = groups(r.b, B).filter(g => takes(g, r.b)); if (hot.length) return { kind: 'atari', text: "The ringed stones are in atari, and this doesn't save them.", ring: hot.flatMap(g => g.s) };
    const eat = groups(b, W).filter(g => g.l.length === 1 && g.l[0] !== ko && g.l[0] === x.moves[0]?.p); if (eat.length) return { kind: 'missed', text: `You could have captured the ringed white ${eat.flatMap(g => g.s).length > 1 ? 'stones' : 'stone'}.`, ring: eat.flatMap(g => g.s) };
    const gone = groups(r.b, B).filter(g => mean(g, y.own) < -.25 && mean(g, x.own) > .15); if (gone.length) return { kind: 'dies', text: gone.length === 1 && gone[0].s.length === 1 && gone[0].s[0] === p ? 'The engine expects White to capture that stone.' : gone.some(g => g.l.length < 3 && G.attack(r.b, g.s[0], r.ko, 20, 0) >= 0) ? 'White can capture the ringed stones now, whatever you do.' : 'The engine expects you to lose the ringed stones after this.', ring: gone.flatMap(g => g.s) };
    if (w >= 0) { const z = play(r.b, w, W, r.ko); if (z) for (const [g, h] of pairs(groups(r.b, B).filter(g => g.l.includes(w)))) if (z.b[g.s[0]] && z.b[h.s[0]] && G.joins(z.b, g.s[0], h.s[0], z.ko, 5) < 0) return { kind: 'cut', text: `White can cut your stones apart at ${name(w)}.`, ring: [...g.s, ...h.s] }; }
    if (x.own[p] > .85) return { kind: 'mine', text: "That area was already yours, so the move doesn't gain much.", ring: [] };
    if (x.own[p] < -.85 && y.own[p] < -.7) return { kind: 'hers', text: 'White already controls that area, so your stone will probably be captured.', ring: [] };
    const edge = p % N === 0 || p % N === 8 || p < N || p >= A - N; if (edge && n < 14) return { kind: 'edge', text: "It's early to play on the edge. Stones there don't surround much.", ring: [] };
    const q = x.moves[0]?.p ?? -1; return { kind: 'bigger', text: q >= 0 ? `There's a bigger move ${place(q)}.` : "There's a bigger move somewhere else.", ring: [] };
  }
}
/* Who controls what: points that are clearly one side's, and the rest. */
function control(own) { const b = own.filter(o => o > .5).length, w = own.filter(o => o < -.5).length; return { b, w, open: A - b - w }; }
/* How many points a move has to lose before the coach speaks up. Stricter opponents, stricter coach. */
const limit = lv => lv < 4 ? 7 : lv < 7 ? 5 : 3.5;
root.Coach = { emptyTriangle, tigersMouth, bamboo, deed, praise, hint, best, blame, control, limit, place };
})(typeof globalThis !== 'undefined' ? globalThis : self);
