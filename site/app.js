/* Goxira: sessions, lessons, Atari Go and saved progress. The rules and the opponent are in go.js. */
{
const F = globalThis.Full, G = globalThis.Go, { B, W, A, name } = G, $ = i => document.getElementById(i);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const day = (t = Date.now()) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const mk = (...r) => Uint8Array.from(r.join(''), c => '.XO'.indexOf(c)), E = '.........';
const at = s => (9 - +s[1]) * 9 + 'ABCDEFGHJ'.indexOf(s[0]);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, libs = n => n === 1 ? '1 liberty' : `${n} liberties`;
let PROB = [], byId = {};

/* ---- The six ideas of stage 1 ---- */
const IDEAS = [
  { k: 'lib', name: 'Liberties', short: 'The empty points beside your stones', ask: 'Tap every liberty of the ringed black stones.', steps: [
    { say: 'Stones never move. What keeps one alive is the empty points right beside it, up, down, left and right. These are its liberties. Tap all four.', b: mk(E, E, E, E, '....X....', E, E, E, E), t: 'E5' },
    { say: 'Stones that touch along a line form one group and share their liberties. Diagonals do not count. Tap every liberty of this pair.', b: mk(E, E, E, E, '...XX....', E, E, E, E), t: 'D5' },
    { say: 'The edge takes liberties away, and so does each enemy stone. Tap the liberties that are left here.', b: mk(E, E, E, E, E, E, E, '.O.......', '.XX......'), t: 'B1' }] },
  { k: 'cap', name: 'Capture', short: 'Take the last liberty', ask: 'Black to play. Capture something.', steps: [
    { say: 'A group with one liberty left is in atari. Fill that last liberty and the stone comes off the board. Capture the white stone.', b: mk(E, E, E, '....X....', '...XO....', '....X....', E, E, E), t: 'E5', ok: ['F5'] },
    { say: 'A group is captured whole. These two white stones share one last liberty. Take it.', b: mk(E, E, E, '...XX....', '..XOO....', '...XX....', E, E, E), t: 'D5', ok: ['F5'] }] },
  { k: 'esc', name: 'Escape', short: 'Save stones that are in atari', ask: 'Black to play. The ringed stones are in atari. Save them.', steps: [
    { say: 'Now your stone is in atari. Extend from it into the open, so the new group has more liberties.', b: mk(E, E, E, '....O....', '...OX....', '....O....', E, E, E), t: 'E5', ok: ['F5'] },
    { say: 'Running is not the only way out. Here one of the attackers is in atari itself. Capture it and your stone is safe.', b: mk(E, E, E, '...XOO...', '..XOX.O..', '....O....', E, E, E), t: 'E5', ok: ['D4'] }] },
  { k: 'dbl', name: 'Double atari', short: 'Attack two groups with one move', ask: 'Black to play. Put two white groups in atari with one move.', intro: 'One move can put two separate groups in atari. White can only save one of them, so you capture the other. Find the point that attacks both.' },
  { k: 'lad', name: 'Ladder', short: 'Chase a stone to the edge', ask: 'Black to play. Start a ladder that captures the ringed stone.', intro: 'Sometimes a stone can run but never gets a third liberty. You put it in atari, it runs, and you do it again, all the way to the edge. That is a ladder. It works in only one direction here, so choose which side to start from.' },
  { k: 'net', name: 'Net', short: 'Block the way out from a distance', ask: 'Black to play. Catch the ringed stone without touching it.', intro: 'When a direct atari lets a stone run away, step back. A move one point away can cover both exits at once, and the stone is caught in a net. Look for a move that does not touch it.' }];
const idea = k => IDEAS.find(i => i.k === k);

/* ---- Progress: saved here, and privately with the person's account when the page can ---- */
const KEY = 'goxira-1', fresh = () => ({ since: 0, games: [], tries: [], cards: {}, ideas: {}, days: [] });
let S = fresh(), run = null, remote = null, sync = 'local', saving = false, dirty = false;
const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
function merge(a, b) {
  if ((b.since || 0) > (a.since || 0)) [a, b] = [b, a];
  if ((a.since || 0) > (b.since || 0)) b = fresh();
  const uni = (x, y, n) => [...new Map([...x, ...y].map(v => [v.at, v])).values()].sort((p, q) => p.at - q.at).slice(-n);
  const cards = { ...a.cards }; for (const i in b.cards) if (!cards[i] || cards[i].at < b.cards[i].at) cards[i] = b.cards[i];
  for (const i in cards) if (i[0] === 'm' && !cards[i].q?.mv) delete cards[i];
  const ideas = { ...b.ideas }; for (const i in a.ideas) ideas[i] = Math.min(a.ideas[i], ideas[i] || Infinity);
  return { since: a.since || 0, games: uni(a.games, b.games, 400), tries: uni(a.tries, b.tries, 400), cards: sorted(cards), ideas: sorted(ideas), days: [...new Set([...a.days, ...b.days])].sort((x, y) => x - y).slice(-400) };
}
const valid = s => s && Array.isArray(s.games) && Array.isArray(s.tries) && Array.isArray(s.days) && s.cards && typeof s.cards === 'object' && s.ideas && typeof s.ideas === 'object';
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { sync = sync === 'cloud' ? sync : 'none'; } push(); }
function keepRun() { try { run ? localStorage.setItem(KEY + '-run', JSON.stringify(run)) : localStorage.removeItem(KEY + '-run'); } catch {} }
async function push() {
  dirty = true; if (!remote || saving) return; saving = true;
  while (dirty) { dirty = false; try { await remote.set({ json: JSON.stringify(S) }); sync = code ? 'code' : 'cloud'; } catch { sync = 'stuck'; break; } }
  saving = false; if (!$('home').hidden) home();
}
/* On its own site there are no accounts: a private code links a person's browsers (functions/sync.mjs). */
const CODES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let code = null, etag = null;
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), n => CODES[n % 32]).join('');
const tidy = t => t.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
const call = (c, body) => fetch('/api/sync', { method: body ? 'PUT' : 'GET', headers: { 'x-goxira-code': c, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), cache: 'no-store' });
const link = { set: async () => {
  for (let i = 0; i < 5; i++) {
    const c = code, r = await call(c, { progress: S, etag }); if (c !== code) return;
    if (r.ok) { etag = (await r.json()).etag; return; }
    if (r.status === 404) { etag = null; continue; }
    if (r.status !== 409) throw Error('sync ' + r.status);
    take(await r.json());
  }
  throw Error('sync busy');
} };
function take(o) { etag = o.etag; if (valid(o.progress)) S = merge(S, o.progress); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let pulling = false;
async function pull() {
  if (!code || pulling || saving) return; pulling = true; const c = code;
  try {
    const r = await call(c); if (c !== code) return;
    if (r.status === 404) { etag = null; remote = link; push(); } else if (!r.ok) throw Error();
    else { const o = await r.json(); if (c !== code) return; take(o); remote = link; sync = 'code'; if (JSON.stringify(S) !== JSON.stringify(merge(fresh(), o.progress))) push(); }
  } catch { remote = link; sync = 'stuck'; } finally { pulling = false; }
  if (!$('home').hidden) home();
}
function setCode(c) { code = c; etag = null; remote = null; sync = 'local'; try { c ? localStorage.setItem(KEY + '-code', c) : localStorage.removeItem(KEY + '-code'); } catch {} codeText(); syncText(); }
function codeText() { $('nocode').hidden = !!code; $('hascode').hidden = !code; $('mycode').textContent = code ? code.match(/.{5}/g).join('-') : ''; }
function codes() {
  $('codes').hidden = false; try { const c = localStorage.getItem(KEY + '-code'); if (c?.length === 20) code = c; } catch {} codeText();
  $('mkcode').onclick = () => { setCode(newCode()); $('cmsg').textContent = 'Syncing is on. Copy the code and enter it on your other device.'; pull(); };
  $('usecode').onclick = async () => {
    const c = tidy($('incode').value); if (c.length !== 20 || [...c].some(x => !CODES.includes(x))) return $('cmsg').textContent = 'A sync code has 20 letters and numbers. Check it and try again.';
    $('cmsg').textContent = 'Looking for your progress…';
    try { const r = await call(c); if (r.status === 404) return $('cmsg').textContent = 'Nothing is saved under that code. Check for a typing mistake.'; if (!r.ok) throw Error(); setCode(c); take(await r.json()); remote = link; await push(); home(); $('incode').value = ''; $('cmsg').textContent = 'Linked. Progress from both devices is combined.'; } catch { $('cmsg').textContent = 'Could not reach the site to check that code. Try again in a moment.'; }
  };
  $('cpcode').onclick = async () => { try { await navigator.clipboard.writeText($('mycode').textContent); $('cmsg').textContent = 'Copied.'; } catch { $('cmsg').textContent = 'Copying did not work here. Write the code down instead.'; } };
  let sure = false; $('offcode').onclick = () => { if (!sure) { sure = true; return $('cmsg').textContent = 'Make sure you have the code saved. Tap Stop syncing here again to unlink this browser. Your progress stays on it.'; } sure = false; setCode(null); home(); $('cmsg').textContent = 'This browser no longer syncs.'; };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); }); addEventListener('online', pull); pull();
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}
async function connect() {
  if (!window.claude) return codes();
  try {
    const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const doc = db.doc('data/users/' + id + '/progress');
    doc.onSnapshot(s => {
      if (s.metadata?.fromCache) return;
      let o = null; try { o = s.exists ? JSON.parse(s.data().json) : null; } catch {}
      const before = JSON.stringify(S); if (valid(o)) S = merge(S, o);
      const now = JSON.stringify(S); try { localStorage.setItem(KEY, now); } catch {}
      sync = 'cloud'; remote = doc;
      if (now !== (valid(o) ? JSON.stringify(merge(fresh(), o)) : '')) push();
      if (now !== before && !$('home').hidden) home(); else if (!$('home').hidden) syncText();
    }, () => { sync = 'stuck'; syncText(); });
  } catch {}
}
const atariGames = () => S.games.filter(g => g.t !== 'f'), fullGames = () => S.games.filter(g => g.t === 'f');
const climb = l => l.reduce((l, g) => Math.max(1, Math.min(9, l + (g.win ? 1 : -1))), 1), level = () => climb(atariGames()), fullLevel = () => climb(fullGames());
const wins = () => atariGames().filter(g => g.win).length;
const due = () => Object.entries(S.cards).filter(([, c]) => c.step < 4 && c.due <= day()).sort((a, b) => a[1].due - b[1].due).map(([i]) => i);
const GAP = [1, 3, 7, 21];
let last = 0; const stamp = () => last = Math.max(Date.now(), last + 1);
function grade(id, ok) {
  const c = S.cards[id], n = stamp(); S.tries.push({ at: n, i: id, ok });
  if (!ok) S.cards[id] = { ...c, step: 0, due: day() + 1, at: n };
  else if (c && c.due <= day()) { const step = c.step + 1; S.cards[id] = { ...c, step, due: day() + (GAP[step] || 0), at: n }; }
  save();
}

/* ---- Drawing ---- */
const P = i => 8 + i * 10.5;
let V = { b: new Uint8Array(A), last: -1, ring: [], mark: [], warn: false, dead: [], who: null }, tap = null, ghost = -1, cur = 40, showCur = false;
const disc = (p, c) => { const x = P(p % 9), y = P((p / 9) | 0); return `<ellipse cx="${x + .5}" cy="${y + .9}" rx="5" ry="4.9" fill="#000" opacity=".28"/><circle cx="${x}" cy="${y}" r="4.95" fill="url(#k${c === B ? 'b' : 'w'})"/>`; };
function draw() {
  let h = '<g stroke="var(--line)" stroke-linecap="square" stroke-width=".45">';
  for (let i = 0; i < 9; i++) h += `<path d="M${P(0)} ${P(i)}H${P(8)}M${P(i)} ${P(0)}V${P(8)}"/>`; h += '</g>';
  for (const p of [20, 24, 40, 56, 60]) h += `<circle cx="${P(p % 9)}" cy="${P((p / 9) | 0)}" r="1.1" fill="var(--line)"/>`;
  for (let i = 0; i < 9; i++) h += `<text x="${P(i)}" y="101.2" text-anchor="middle" font-size="3.2" fill="var(--ink)">${'ABCDEFGHJ'[i]}</text><text x="0" y="${P(i) + 1.1}" font-size="3.2" fill="var(--ink)">${9 - i}</text>`;
  for (let p = 0; p < A; p++) if (V.b[p]) h += disc(p, V.b[p]);
  if (V.who) V.who.forEach((w, p) => { if (w && (!V.b[p] || V.dead.includes(p))) h += `<rect x="${P(p % 9) - 1.5}" y="${P((p / 9) | 0) - 1.5}" width="3" height="3" fill="${w === B ? '#111' : '#fff'}" stroke="#7a5a2a" stroke-width=".3"/>`; });
  else for (const p of V.dead) h += `<g stroke="#b3240f" stroke-width="1.3" stroke-linecap="round"><path d="M${P(p % 9) - 2} ${P((p / 9) | 0) - 2}l4 4m0 -4l-4 4"/></g>`;
  const ring = (p, c, r = 5.5, w = 1) => `<circle cx="${P(p % 9)}" cy="${P((p / 9) | 0)}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  if (V.warn) for (const g of G.groups(V.b)) if (g.l.length === 1) for (const s of g.s) h += ring(s, 'var(--red)', 5.4, .9);
  for (const p of V.ring) if (V.b[p]) h += ring(p, V.b[p] === B ? '#fff' : '#b3240f', 2.6, 1);
  if (V.last >= 0 && V.b[V.last]) h += `<circle cx="${P(V.last % 9)}" cy="${P((V.last / 9) | 0)}" r="1.3" fill="${V.b[V.last] === B ? '#fff' : '#b3240f'}"/>`;
  for (const p of V.mark) h += `<circle cx="${P(p % 9)}" cy="${P((p / 9) | 0)}" r="2.7" fill="#b3240f" stroke="#fff" stroke-width=".7"/>`;
  if (ghost >= 0) { const x = P(ghost % 9), y = P((ghost / 9) | 0); h += `<path d="M${P(0)} ${y}H${P(8)}M${x} ${P(0)}V${P(8)}" stroke="var(--red)" stroke-width=".8"/>` + (V.b[ghost] ? '' : `<circle cx="${x}" cy="${y}" r="4.95" fill="#1d1a17" opacity=".55"/>`); }
  if (showCur) h += `<rect x="${P(cur % 9) - 5.2}" y="${P((cur / 9) | 0) - 5.2}" width="10.4" height="10.4" rx="1.5" fill="none" stroke="var(--red)" stroke-width="1"/>`;
  $('board').innerHTML = h;
}
const show = (b, o = {}) => { V = { b, last: -1, ring: [], mark: [], warn: false, dead: [], who: null, ...o }; draw(); };
const say = (t, mood = 'calm') => { $('say').textContent = t; $('note').dataset.mood = mood; };
function acts(...list) { $('acts').replaceChildren(...list.map(([t, f, main]) => { const b = document.createElement('button'); b.textContent = t; b.type = 'button'; b.className = 'gx-btn ' + (main ? 'gx-btn-primary' : 'gx-btn-secondary'); b.onclick = f; return b; })); }

/* ---- Showing what a move leads to ---- */
let tok = 0;
async function step(b, p, c, ko, o) { const r = G.play(b, p, c, ko); show(r.b, { last: p, ...o }); return r; }
/* The owner of t runs and the other side keeps catching, until the stones come off. */
async function chase(b, t, ko, my, by = B) {
  for (let i = 0; i < 40; i++) {
    let best = -1, top = 1;
    for (const p of G.group(b, t).l) { const r = G.play(b, p, G.other(by), ko); if (r) { const n = G.group(r.b, t).l.length; if (n > top) { top = n; best = p; } } }
    if (best >= 0) { await sleep(330); if (my !== tok) return; const r = await step(b, best, G.other(by), ko, { ring: [t] }); b = r.b; ko = r.ko; }
    const p = G.attack(b, t, ko, 40, 1); if (p < 0) return b;
    await sleep(330); if (my !== tok) return;
    const r = await step(b, p, by, ko, { ring: [t] }); b = r.b; ko = r.ko; if (!b[t]) return b;
  }
  return b;
}

/* ---- One problem on the board. Resolves true if solved at the first try. ---- */
function puzzle(q, head, onDone) {
  const my = ++tok, b0 = Uint8Array.from(q.b, Number), k = q.k, ko0 = q.ko ?? -1; let bad = 0, busy = false, got = [];
  const own = k === 'missed' || k === 'danger' || k === 'big', target = q.t >= 0 ? q.t : -1, ring = target >= 0 ? (k === 'lib' || k === 'esc' ? G.group(b0, target).s : [target]) : q.ring || [];
  $('title').textContent = head;
  const ask = own ? (k === 'big' ? `Your turn again. The cross marks ${name(q.played)}, where you played. ${q.sort === 'lost' ? 'Find a move that saves the ringed stones.' : q.sort === 'missed' ? 'Find a move that goes after the ringed stones.' : `Find a bigger move. Look at the ${q.where || 'whole board'}.`}` : k === 'missed' ? `Your turn again. The ringed white stones have one liberty left. Take them.` : `Your turn again. The cross marks ${name(q.played)}, where you played. Find a move that keeps ${q.ring.length ? 'the ringed stones' : 'your stones'} safe.`) : q.say || idea(k).ask;
  const reset = () => { busy = false; show(b0, { ring, mark: got, dead: own ? [q.played] : [] }); };
  const finish = () => { tap = null; acts(['Next', () => { if (my === tok) onDone(!bad); }, 1]); };
  const reveal = async () => { bad++; busy = true; acts(); if (k === 'lib') { got = q.ok.slice(); reset(); say(`Here they are: ${libs(q.ok.length)}.`, 'calm'); return finish(); } await win(q.ok[0], true); };
  const hint = () => acts(['Show me', reveal]);
  async function win(p, shown) {
    busy = true; tap = null; acts();
    let r = G.play(b0, p, B, ko0); show(r.b, { last: p, ring: r.b[target] ? [target] : [] }); const yes = shown ? `The move is ${name(p)}. ` : 'Yes. ';
    if (r.cap.length && k !== 'big') say(yes + (k === 'esc' ? 'With the attacker gone, your stones can breathe again.' : `That takes the last liberty, and ${plural(r.cap.length, 'stone')} come${r.cap.length === 1 ? 's' : ''} off.`), 'glad');
    else if (k === 'esc') say(yes + `Your stones now have ${libs(G.group(r.b, target).l.length)}, and White cannot catch them.`, 'glad');
    else if (k === 'big') say(yes + `That keeps about ${plural(Math.round(q.loss), 'point')} that ${name(q.played)} gave away.`, 'glad');
    else if (k === 'danger') say(yes + 'White has no direct attack that wins a stone now.', 'glad');
    else if (k === 'dbl') {
      say(yes + 'Two groups are in atari at once.', 'glad'); await sleep(750); if (my !== tok) return;
      const h = G.groups(r.b, W).filter(g => g.l.length === 1); let z = null, m = -1;
      for (const g of h) { const c = G.play(r.b, g.l[0], W, r.ko); if (c && (!z || G.group(c.b, g.l[0]).l.length > G.group(z.b, m).l.length)) { z = c; m = g.l[0]; } }
      if (z) { show(z.b, { last: m }); await sleep(750); if (my !== tok) return; } else z = r;
      const e = G.groups(z.b, W).find(g => g.l.length === 1 && G.play(z.b, g.l[0], B, z.ko));
      if (e) { show(G.play(z.b, e.l[0], B, z.ko).b, { last: e.l[0] }); say(yes + 'Two groups were in atari. White saved one, so you took the other.', 'glad'); }
    } else {
      say(yes + (k === 'lad' ? 'Watch the ladder run.' : 'Watch White try to get out.'), 'glad'); await chase(r.b, target, r.ko, my); if (my !== tok) return;
      say(yes + (k === 'lad' ? 'Every step gave White two liberties and you took one back, until the edge ended it.' : 'Both exits were covered, so there was nowhere to go.'), 'glad');
    }
    finish();
  }
  async function miss(p, c) {
    bad++; busy = true; acts(); const r = G.play(b0, p, B, ko0); show(r.b, { last: p, ring: target >= 0 && r.b[target] ? [target] : [] });
    let t = '', w = -1;
    if (k === 'cap' || k === 'missed') t = 'That captures nothing. Look for a white group with only one empty point beside it.';
    else if (k === 'big') t = p === q.played ? 'That is the move you played. Try somewhere else.' : c ? `The engine puts that about ${plural(Math.max(1, Math.round(c)), 'point')} behind the best move. ${q.where ? `Look at the ${q.where}.` : 'Look for something bigger.'}` : 'The engine has better moves than that one.';
    else if (k === 'dbl') t = 'White has an answer to that. Look for one point that touches two white groups at once.';
    else if (k === 'esc') { w = G.attack(r.b, target, r.ko, 40, 2); t = G.group(r.b, target).l.length === 1 ? `Your stones still have one liberty, so White plays ${name(w)} and takes them.` : `White plays ${name(w)} and can still catch them.`; }
    else if (k === 'danger') { const d = G.doomed(r.b, B, r.ko, 16)[0]; if (d) { w = G.attack(r.b, d.s[0], r.ko, 16, 0); t = `White plays ${name(w)}, and ${d.s.length === 1 ? 'a stone' : 'those stones'} can no longer be saved.`; } else t = 'Not that one.'; }
    else { w = G.defend(r.b, target, r.ko, 40, 1); t = w > 0 ? `White plays ${name(w)} and gets away.` : 'That gives White too much room.'; }
    say(t, 'oops'); await sleep(700); if (my !== tok) return;
    if (w >= 0) { const z = G.play(r.b, w, W, r.ko); if (z) show(z.b, { last: w }); }
    acts(['Try again', () => { reset(); say(ask); hint(); }, 1], ['Show me', reveal]);
  }
  tap = p => {
    if (busy) return;
    if (k === 'lib') {
      if (got.includes(p)) return;
      if (q.ok.includes(p)) { got.push(p); reset(); if (got.length === q.ok.length) { busy = true; say(`That's all of them: ${libs(got.length)}.`, 'glad'); finish(); } else say(`${got.length} found. Keep going.`); }
      else { bad++; say(b0[p] ? 'A stone is standing there, so it is not a liberty.' : `${name(p)} is not directly beside the ringed stones. Diagonals do not count.`, 'oops'); }
      return;
    }
    const r = G.play(b0, p, B, ko0); if (!r) { say(b0[p] ? 'There is already a stone there.' : 'That move is not allowed: the stone would have no liberties.', 'oops'); return; }
    let ok = q.ok.includes(p);
    if (!ok && (k === 'lad' || k === 'net')) ok = G.defend(r.b, target, r.ko, 40, 1) < 0;
    if (!ok && k === 'esc') ok = G.group(r.b, target).l.length > 1 && G.attack(r.b, target, r.ko, 40, 2) < 0;
    if (!ok && k === 'big' && p !== q.played) {
      busy = true; acts(); show(r.b, { last: p, ring }); say('The engine is checking that move…', 'think');
      return Promise.all([F.analyze(q.mv, 100, q.komi), F.analyze([...q.mv, p], 100, q.komi)]).then(([x, y]) => { if (my !== tok) return; const c = F.cost(x, y); c <= Math.max(2, q.loss * .35) ? win(p) : miss(p, c); }, () => { if (my === tok) miss(p); });
    }
    ok ? win(p) : miss(p);
  };
  reset(); say(ask, 'think'); hint();
}

/* A key moment starts by replaying the person's own game up to the move in question. */
async function recap(q, head, onDone) {
  const my = ++tok; tap = null; $('title').textContent = head;
  const b = Uint8Array.from(q.b, Number), p = q.played, r = G.play(b, p, B, q.ko), go = () => puzzle(q, head, onDone);
  const mine = async () => {
    tok = my; let ended = false;
    show(r.b, { last: p, ring: q.k === 'danger' ? [] : q.ring });
    if (q.k === 'big') { say(`Move ${q.n}: you played ${name(p)}. The engine puts the cost at about ${plural(Math.round(q.loss), 'point')}${q.where ? `, mostly around the ${q.where}` : ''}.`, 'think'); return acts(['Show me why', async () => {
      if (ended) return; ended = true; acts(); let b2 = r.b, k2 = r.ko;
      for (const [i, m] of q.pv.entries()) { await sleep(620); if (my !== tok) return; if (m < 0) break; const z = G.play(b2, m, i % 2 ? B : W, k2); if (!z) break; b2 = z.b; k2 = z.ko; show(b2, { last: m, ring: q.ring }); }
      say(q.sort === 'lost' ? 'The stones that were ringed are lost from here, as the engine sees it. A better move would have saved them.' : q.sort === 'missed' ? 'The ringed white stones were there to be captured. From here the engine expects them to live.' : 'White gets the bigger points first. This is how the engine expects it to go on.', 'oops');
      acts(['Go back and fix it', go, 1]);
    }, 1]); }
    if (q.k === 'missed') { say(`Move ${q.n}: you played ${name(p)}. The ringed white stones had only one liberty left, so you could have captured them instead.`, 'think'); return acts(['Go back and try it', go, 1]); }
    say(`Move ${q.n}: you played ${name(p)}. That left some of your stones in trouble.`, 'think');
    acts(['Show me why', async () => {
      if (ended) return; ended = true; acts(); say(`White can start at ${name(q.w)}.`, 'oops'); await sleep(600); if (my !== tok) return;
      const z = await step(r.b, q.w, W, r.ko, { ring: r.b[q.at] ? [q.at] : [] }); if (z.b[q.at]) await chase(z.b, q.at, z.ko, my, W); if (my !== tok) return;
      say('Your stones come off, whatever you try. This is what White could do, not always what White did.', 'oops'); acts(['Go back and fix it', go, 1]);
    }, 1]);
  };
  let skip = false; acts(['Skip the replay', () => { skip = true; tok++; mine(); }]);
  say('Here is your game again, up to the move that mattered.', 'think');
  let c = q.k === 'big' ? new Uint8Array(A) : opening(), ko = -1; const from = q.k === 'big' ? q.mv.length - 10 : 0; show(c); await sleep(q.k === 'big' ? 100 : 500);
  for (const [i, m] of q.mv.entries()) { if (skip || my !== tok) return; if (m < 0) { ko = -1; continue; } const s = G.play(c, m, i % 2 ? W : B, ko); if (!s) break; c = s.b; ko = s.ko; if (i < from) continue; show(c, { last: m }); await sleep(480); }
  if (!skip && my === tok) mine();
}

/* ---- Atari Go ---- */
const opening = () => mk(E, E, E, '...OX....', '...XO....', E, E, E, E);
function atari(onDone) {
  const my = ++tok, lv = level(), seq = []; let b = opening(), ko = -1, turn = true, n = 0, mv = [];
  if (run?.g?.lv === lv && run.g.mv) { mv = run.g.mv.slice(); b = Uint8Array.from(run.g.b, Number); ko = run.g.ko; n = run.g.n; seq.push(...run.g.seq.map(s => ({ ...s, b: Uint8Array.from(s.b, Number) }))); }
  const store = () => { if (run) { run.g = { lv, mv, b: [...b].join(''), ko, n, seq: seq.map(s => ({ ...s, b: [...s.b].join('') })) }; keepRun(); } };
  let warn; try { warn = localStorage.getItem(KEY + '-warn'); } catch {} warn = warn ? warn === '1' : lv < 3;
  $('title').textContent = `Atari Go, level ${lv}`;
  const view = l => show(b, { last: l, warn }), buttons = () => acts([warn ? 'Hide atari rings' : 'Show atari rings', () => { warn = !warn; try { localStorage.setItem(KEY + '-warn', warn ? '1' : '0'); } catch {} view(V.last); buttons(); }], ['Resign', () => { if (turn) end(false, 0, true); }]);
  function end(win, k, gaveUp) {
    turn = false; tap = null; const id = stamp(); S.games.push({ at: id, lv, win, n, mv });
    if (run) delete run.g;
    const t = seq.length ? G.turningPoint(seq, win) : null; let kept = null;
    if (t) { kept = 'm' + id; S.cards[kept] = { step: 0, due: day() + 1, at: id, q: { id: kept, k: t.kind, b: [...t.b].join(''), ko: t.ko, played: t.played, ok: t.ok, t: -1, ring: t.ring, w: t.w, at: t.at, mv: mv.slice(0, t.i * 2), n: t.i * 2 + 1 } }; }
    const own = Object.entries(S.cards).filter(([i]) => i[0] === 'm').sort((x, y) => x[1].at - y[1].at); while (own.length > 60) delete S.cards[own.shift()[0]];
    save(); const to = level();
    say(gaveUp ? 'You resigned this one.' : win ? `${k ? `You captured ${plural(k, 'stone')}` : 'White has no move left'} and you win.${to > lv ? ` Next time you meet level ${to}.` : ''}` : `White captured ${plural(k, 'stone')} and wins.${to < lv ? ` The next opponent drops to level ${to}.` : ''}`, win ? 'glad' : 'oops');
    acts([kept && run ? 'See the key moment' : 'Next', () => { if (my === tok) onDone(kept, win); }, 1]);
  }
  async function white() {
    turn = false; await sleep(420); if (my !== tok) return;
    const p = G.pick(b, W, lv, ko); if (p < 0) return end(true, 0);
    const r = G.play(b, p, W, ko); n++; mv.push(p);
    if (r.cap.length) { show(b, { dead: r.cap }); say(`White plays ${name(p)}…`, 'oops'); await sleep(900); if (my !== tok) return; b = r.b; show(b, { last: p }); return end(false, r.cap.length); }
    b = r.b; ko = r.ko; turn = true; store(); view(p); say(`White played ${name(p)}. Your turn.`, 'think');
    if (!G.legal(b, B, ko).length) end(false, 0, true);
  }
  tap = p => {
    if (!turn) return;
    const r = G.play(b, p, B, ko); if (!r) return say(b[p] ? 'There is already a stone there.' : p === ko ? 'You cannot retake that point straight away. Play elsewhere first.' : 'That move is not allowed: the stone would have no liberties.', 'oops');
    seq.push({ b, ko, p }); n++; mv.push(p); b = r.b; ko = r.ko;
    if (r.cap.length) { show(b, { last: p }); return end(true, r.cap.length); }
    view(p); say('White is thinking…', 'think'); white();
  };
  view(-1); buttons(); say(n ? 'Your game is still here. Your turn, as Black.' : `First to capture wins. You are Black and play first.${warn ? ' Red rings show stones in atari.' : ''}`, 'think');
}

/* ---- A full 9×9 game ---- */
async function fullGame(onDone) {
  const my = ++tok, lv = fullLevel(), k = F.komi(lv), kept0 = run?.g?.f && run.g.lv === lv; let mv = kept0 ? run.g.mv.slice() : [], ev = [], st = F.replay(mv), turn = false; tap = null;
  $('title').textContent = `Full game, level ${lv}`; show(st.b, { last: mv.at(-1) ?? -1 });
  const live = () => my === tok, store = () => { if (run) { run.g = { f: 1, lv, mv }; keepRun(); } };
  const broke = e => { if (!live()) return; turn = false; tap = null; say(`The engine stopped: ${e.message} Your game is saved.`, 'oops'); acts(['Try again', () => { if (live()) fullGame(onDone); }, 1]); };
  const caps = () => { let b = 0, w = 0; for (let i = 0, s = [new Uint8Array(A), -1]; i < mv.length; i++) { if (mv[i] < 0) { s[1] = -1; continue; } const r = G.play(s[0], mv[i], i % 2 ? W : B, s[1]); i % 2 ? w += r.cap.length : b += r.cap.length; s = [r.b, r.ko]; } return b || w ? ` Captured so far: you ${b}, White ${w}.` : ''; };
  const look = v => { const n = mv.length; if (!ev[n]) ev[n] = F.analyze(mv.slice(), v, k); return ev[n]; };
  const mine = t => { turn = true; look(48).catch(() => {}); say(t, 'think'); acts(['Pass', () => { if (turn) move(-1); }], ['Resign', () => { if (turn) end(null); }]); };
  acts(); say('Loading the engine…', 'think');
  try { await F.load(n => { if (live()) say(`Downloading the engine: ${(n / 1e6).toFixed(1)} of 4.1 MB. This happens once.`, 'think'); }); } catch (e) { return broke(e); }
  if (!live()) return;
  async function white() {
    turn = false; acts(); say('White is thinking…', 'think'); const t0 = Date.now();
    try {
      const a = await look(48), p = F.choose(a, st.b, W, st.ko, lv, mv.at(-1) ?? 0); await sleep(Math.max(0, 350 - (Date.now() - t0))); if (!live()) return;
      mv.push(p); st = F.replay(mv); store(); show(st.b, { last: p });
      if (p < 0 && mv.at(-2) === -1) return count();
      mine(p < 0 ? 'White passes, because it sees nothing left to gain. If you agree, pass too and we count the board.' : `White played ${name(p)}. Your turn.${caps()}`);
    } catch (e) { broke(e); }
  }
  function move(p) {
    if (!turn) return;
    if (p >= 0) { if (!G.play(st.b, p, B, st.ko)) return say(st.b[p] ? 'There is already a stone there.' : p === st.ko ? 'You cannot retake that point straight away. Play elsewhere first.' : 'That move is not allowed: the stone would have no liberties.', 'oops'); }
    mv.push(p); st = F.replay(mv); store(); show(st.b, { last: p }); if (p < 0 && mv.at(-2) === -1) return count(); white();
  }
  async function count() {
    turn = false; acts(); say('Counting the board…', 'think');
    try {
      const a = await F.analyze(mv.slice(), 100, k), s = F.score(st.b, a.own, k); if (!live()) return; show(st.b, { who: s.who, dead: s.dead });
      const n = v => String(v).replace('.5', '½');
      say(`Black has ${s.black} points and White has ${s.white}, plus ${n(k).replace(/^0/, '')} for playing second. ${s.lead > 0 ? 'You win' : 'White wins'} by ${n(Math.abs(s.lead)).replace(/^0/, '')}.${s.dead.length ? ' Stones with a square on them count as captured.' : ''}`, s.lead > 0 ? 'glad' : 'calm');
      acts(['Finish', () => { if (live()) end(s.lead); }, 1], ['That looks wrong, keep playing', () => { if (live()) { show(st.b); mv.length % 2 ? white() : mine('Play on. Capture the stones in question to settle it, then pass again.'); } }]);
    } catch (e) { broke(e); }
  }
  async function end(lead) {
    turn = false; tap = null; const win = lead !== null && lead > 0, at = stamp(); acts(); say('Looking for the move that mattered most…', 'think');
    const o = { at, lv, win, n: mv.length, mv, t: 'f', s: lead }; S.games.push(o); if (run) { delete run.g; keepRun(); } let kept = null;
    try {
      const v = await Promise.all(ev.map(e => e?.catch(() => null))), rank = [];
      for (let i = 0; i < mv.length; i += 2) if (mv[i] >= 0 && v[i] && v[i + 1]) rank.push([F.cost(v[i], v[i + 1]), i]);
      rank.sort((x, y) => y[0] - x[0]); let top = null;
      for (const [c, i] of rank.slice(0, 3)) { if (c < 4) break; const x = await F.analyze(mv.slice(0, i), 160, k), y = await F.analyze(mv.slice(0, i + 1), 160, k), z = F.cost(x, y); if (z > (win ? 8 : 4) && (!top || z > top.z)) top = { z, i, x, y }; }
      if (top) {
        const { z, i, x, y } = top, r = F.replay(mv.slice(0, i)), best = x.moves[0], after = await F.analyze([...mv.slice(0, i), best.p], 100, k), d = F.difference(r.b, after.own, y.own), sort = d.lost.length ? 'lost' : d.missed.length ? 'missed' : 'big';
        const ok = x.moves.filter((m, j) => m.p >= 0 && m.p !== mv[i] && (!j || (m.visits >= 6 && x.moves[0].lead - m.lead < Math.max(1.5, z * .2)))).map(m => m.p), pt = s => /^pass$/i.test(s) ? -1 : (9 - +s.slice(1)) * 9 + 'ABCDEFGHJ'.indexOf(s[0]);
        if (ok.length) { kept = 'm' + at; S.cards[kept] = { step: 0, due: day() + 1, at, q: { id: kept, k: 'big', b: [...r.b].join(''), ko: r.ko, played: mv[i], ok, t: -1, ring: sort === 'lost' ? d.lost : sort === 'missed' ? d.missed : [], sort, where: d.where, loss: z, pv: (y.moves[0]?.pv || []).slice(0, 5).map(pt), mv: mv.slice(0, i), n: i + 1, komi: k } }; }
      }
    } catch {}
    save(); if (!live()) return; const to = fullLevel(), t = to > lv ? ` The next opponent is level ${to}.` : to < lv ? ` The next opponent drops to level ${to}.` : '';
    say((lead === null ? 'You resigned this one.' : win ? `You won a full game by ${String(lead).replace(".5", "½").replace(/^0/, "")} points.` : `White won by ${String(-lead).replace(".5", "½").replace(/^0/, "")} points.`) + t + (kept ? '' : ' No single move decided it.'), win ? 'glad' : 'calm');
    acts([kept && run ? 'See the key moment' : 'Next', () => { if (live()) onDone(kept, win); }, 1]);
  }
  tap = move;
  if (mv.length > 1 && mv.at(-1) === -1 && mv.at(-2) === -1) count(); else if (mv.length % 2) white();
  else mine(mv.length ? 'Your game is still here. Your turn, as Black.' : 'Surround more of the board than White does. Your stones count, and so do the empty points only you can reach. You are Black and play first.');
}

/* ---- A session is a list of small steps ---- */
const PH = ['Review', 'Learn', 'Play', 'Keep'];
const nextIdea = () => IDEAS.find(i => !S.ideas[i.k]);
const unseen = (k, n) => { const t = new Set(S.tries.map(x => x.i)), all = PROB.filter(q => q.k === k), f = all.filter(q => !t.has(q.id)); return (f.length >= n ? f : [...f, ...all.filter(q => t.has(q.id)).sort(() => Math.random() - .5)]).slice(0, n).map(q => q.id); };
function learn(i) {
  const L = [], demo = i.steps ? 0 : 1, ids = unseen(i.k, 4 + demo);
  if (i.steps) i.steps.forEach((_, s) => L.push({ t: 'demo', k: i.k, s, ph: 1 })); else L.push({ t: 'demo', k: i.k, id: ids.shift(), ph: 1 });
  ids.forEach(id => L.push({ t: 'puz', id, ph: 1 })); L.push({ t: 'learnt', k: i.k, ph: 1 }); return L;
}
function weakest() { const sc = IDEAS.map(i => { const r = S.tries.filter(t => t.i.startsWith(i.k)).slice(-12); return [i.k, r.length ? r.filter(t => t.ok).length / r.length : 0]; }).sort((a, b) => a[1] - b[1]); return [...unseen(sc[0][0], 3), ...unseen(sc[1][0], 2)]; }
function today() {
  const n = nextIdea(), q = due().slice(0, 5).map(id => ({ t: 'puz', id, ph: 0 }));
  q.push(...(n ? learn(n) : weakest().map(id => ({ t: 'puz', id, ph: 1 }))), { t: 'game', ph: 2 });
  begin({ kind: 'day', i: 0, q });
}
function begin(r) { run = r; keepRun(); $('home').hidden = true; $('work').hidden = false; document.body.classList.add('working'); scrollTo(0, 0); next(); }
function next() {
  const s = run.q[run.i], full = run.kind === 'day';
  $('phase').hidden = !full; if (full) $('phase').innerHTML = PH.map((p, i) => `<span class="${s ? i <= s.ph ? 'on' : '' : 'on'}">${p}</span>`).join('');
  if (!s) return done();
  const go = () => { run.i++; keepRun(); next(); }, i = s.k && idea(s.k);
  if (s.t === 'demo') {
    const st = i.steps?.[s.s], q = st ? { k: i.k, b: [...st.b].join(''), t: at(st.t), ok: i.k === 'lib' ? G.group(st.b, at(st.t)).l : st.ok.map(at), say: st.say, demo: 1 } : { ...byId[s.id], say: i.intro };
    puzzle(q, i.name, go);
  } else if (s.t === 'puz') { const q = byId[s.id] || S.cards[s.id]?.q; if (!q) return go(); (q.mv ? recap : puzzle)(q, q.mv ? 'A key moment from your game' : s.ph === 0 ? 'From your review pile' : idea(q.k)?.name || 'Your key moment', ok => { grade(s.id, ok); go(); }); }
  else if (s.t === 'learnt') { S.ideas[s.k] = S.ideas[s.k] || stamp(); save(); go(); }
  else if (s.t === 'game' || s.t === 'full') (s.t === 'full' ? fullGame : atari)((kept, win) => { run.win = win; if (kept) run.q.push({ t: 'keep', id: kept, ph: 3 }); go(); });
  else if (s.t === 'keep') { const q = S.cards[s.id]?.q; if (!q) return go(); recap(q, 'The key moment', () => { run.kept = 1; go(); }); }
}
function done() {
  tap = null; tok++; const full = run.kind === 'day', kept = run.kept, taught = [...run.q].reverse().find(s => s.t === 'learnt'), played = run.q.some(s => s.t === 'game' || s.t === 'full'), again = run.q.some(s => s.t === 'full') ? 'full' : 'game';
  if (full && !S.days.includes(day())) { S.days.push(day()); save(); }
  show(new Uint8Array(A)); $('title').textContent = full ? 'Session done' : 'All done';
  const bits = []; if (taught) bits.push(`You worked on ${idea(taught.k).name.toLowerCase()}.`); if (played) bits.push(run.win ? 'You won your game.' : 'The game got away this time.'); if (kept) bits.push('Its key moment is in your review pile and comes back tomorrow.'); if (!bits.length) bits.push('That is enough for now.');
  say(bits.join(' '), 'glad'); acts(['Home', leave, 1], ['Play another game', () => begin({ kind: 'extra', i: 0, q: [{ t: again, ph: 2 }] })]);
  run = null; keepRun();
}
function leave() { tok++; tap = null; $('work').hidden = true; $('home').hidden = false; document.body.classList.remove('working'); view(); home(); scrollTo(0, 0); }

/* ---- Home ---- */
function syncText() {
  $('sync').textContent = { cloud: 'Your progress is saved with your Claude account, so it follows you to any browser where you open this page signed in.', code: 'Your progress is saved in this browser and synced to every device that uses your code.', local: 'Your progress is saved in this browser only.', stuck: 'Your progress is saved in this browser. Syncing it did not work just now, and the page tries again after your next move.', none: 'This browser is not letting the page save. Copy a backup before you close it.' }[sync];
}
/* The diagram beside today's idea, drawn to the design system's board standard. */
const FIG = { lib: 'A lone stone has four liberties, marked here', cap: 'White has one liberty left', esc: 'The black stone is in atari', dbl: 'One black move attacks two groups', lad: 'Can the ringed stone be chased to the edge?', net: 'Can the ringed stone be caught from a distance?' };
function figure(i) {
  const st = i.steps?.[0], q = st ? null : PROB.find(p => p.k === i.k); if (!st && !q) return;
  const b = st ? st.b : Uint8Array.from(q.b, Number), t = st ? at(st.t) : q.t;
  $('figure').innerHTML = goban(b, { ring: t >= 0 && i.k !== 'lib' ? [t] : [], mark: i.k === 'lib' ? G.group(b, t).l : [] });
  $('figcap').textContent = `Figure ${IDEAS.indexOf(i) + 1}. ${FIG[i.k]}.`;
}
function goban(b, { ring = [], mark = [] } = {}) {
  const X = p => 34 + (p % 9) * 36, Y = p => 34 + ((p / 9) | 0) * 36; let h = '<rect x="14" y="14" width="328" height="328" fill="var(--goban-wood)" stroke="var(--goban-wood-edge)"/>';
  for (let i = 0; i < 9; i++) { const c = 34 + i * 36; h += `<path d="M34 ${c}H322M${c} 34V322" stroke="var(--goban-grid)" stroke-width=".9" stroke-linecap="square"/><text x="${c}" y="9" text-anchor="middle">${'ABCDEFGHJ'[i]}</text><text x="6" y="${c + 3}" text-anchor="middle">${9 - i}</text>`; }
  for (const p of [20, 24, 40, 56, 60]) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="2.6" fill="var(--goban-grid)"/>`;
  b.forEach((c, p) => { if (c) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="15.5" fill="var(--stone-${c === B ? 'black' : 'white'})" stroke="var(--stone-${c === B ? 'black' : 'white'}-rim)"/>`; });
  for (const p of ring) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="6" fill="none" stroke="var(--fig-ring)" stroke-width="1.8"/>`;
  for (const p of mark) h += `<rect x="${X(p) - 5}" y="${Y(p) - 5}" width="10" height="10" fill="var(--fig-mark)"/>`;
  return `<svg viewBox="0 0 356 356" role="img" aria-label="Go diagram on a 9 by 9 board">${h}</svg>`;
}
function stats() {
  const f = fullGames(), a = atariGames(), w = l => l.filter(g => g.win).length, ok = S.tries.filter(t => t.ok).length;
  $('stats').replaceChildren(...[['Sessions finished', S.days.length ? plural(S.days.length, 'day') : 'None yet'], ['Ideas learned', `${Object.keys(S.ideas).length} of ${IDEAS.length}`], ['Problems right first time', S.tries.length ? `${ok} of ${S.tries.length}` : 'None yet'], ['Atari Go', a.length ? `Level ${level()}, ${w(a)} of ${a.length} won` : 'Not played yet'], ['Full 9×9 games', f.length ? `Level ${fullLevel()}, ${w(f)} of ${f.length} won` : 'Not played yet']].flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; d.className = 'gx-num'; return [t, d]; }));
}
/* Study, Board and Profile are views of one page, named in the address after the #. */
const VIEWS = ['study', 'board', 'profile'];
function view() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'study';
  for (const x of VIEWS) $('view-' + x).hidden = x !== v;
  for (const l of document.querySelectorAll('[data-view]')) l.dataset.view === v ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  $('notice').hidden = true; confirmTwice = false;
}
function home() {
  const n = nextIdea(), d = due().length, l = level(), w = wins(), did = S.days.includes(day()), stage = !n && w >= 3;
  $('today').textContent = run ? 'Continue where you left off' : did ? 'Start another session' : "Start today's session";
  $('headline').textContent = run ? 'Pick up where you left off.' : n ? `${n.name}, then one game.` : 'A mixed review, then one game.';
  $('notice').hidden = true; confirmTwice = false; figure(n || IDEAS[0]);
  $('hello').textContent = run ? 'You are partway through. Pick it up from the same spot.' : stage ? 'You have finished the Capture stage. The next stage, Survive, is still being built, so keep your eye in here.' : !S.games.length && !S.tries.length ? 'Ten minutes: one idea, one quick game, and one mistake worth keeping.' : `${d ? `${plural(d, 'review')}, then ` : ''}${n ? `today's idea is ${n.name.toLowerCase()}` : 'a mix of what you find hardest'}, then one game.`.replace(/^./, c => c.toUpperCase());
  $('ideas').innerHTML = IDEAS.map((i, x) => { const st = S.ideas[i.k] ? 'done' : i === n ? 'active' : 'open'; return `<button type="button" class="gx-lesson-cell" data-k="${i.k}"><span class="cell-top"><span class="gx-kicker gx-num">0${x + 1}</span><span class="gx-stone-dot gx-stone-dot--${st}" role="img" aria-label="${{ done: 'Learned', active: 'Next', open: 'Not started' }[st]}"></span></span><span><span class="gx-lesson-title">${i.name}</span><span class="gx-lesson-desc">${i.short}.</span></span></button>`; }).join('');
  $('learned').textContent = `${IDEAS.filter(i => S.ideas[i.k]).length} / ${IDEAS.length} learned`;
  $('lvsay').textContent = `Level ${l} of 9. ${G.LEVELS[l].say}.`; $('lv').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
  $('lvnote').textContent = 'First to capture wins. A few minutes a game.';
  const dots = (l, w) => l.slice(-10).map(g => `<i class="gx-stone-dot gx-stone-dot--${g.win ? 'done' : 'open'}" title="${g.win ? 'Won' : 'Lost'} at level ${+g.lv}"></i>`).join('') + (l.length ? `<span>${plural(w, 'win')} in ${plural(l.length, 'game')}</span>` : '');
  $('dots').innerHTML = dots(atariGames(), w); const fl = fullLevel(), fg = fullGames(); $('fdots').innerHTML = dots(fg, fg.filter(g => g.win).length);
  $('flv').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < fl ? 'on' : ''}"></i>`).join(''); $('flvsay').textContent = `Level ${fl} of 9. ${F.LEVELS[fl].say}.`; $('playfull').textContent = run?.g?.f ? 'Continue your full game' : 'Play a full game';
  const all = Object.values(S.cards).filter(c => c.step < 4).length;
  $('pile').textContent = !all ? 'Empty for now. Problems you miss and key moments from your games land here, and come back after 1, 3, 7 and 21 days.' : `${plural(all, 'position')} in the pile, ${d || 'none'} due today. Each comes back after 1, 3, 7 and 21 days.`;
  $('revnow').hidden = !d; stats(); syncText();
}
const replaceRun = f => { if (!run || confirmTwice) { confirmTwice = false; f(); } else { confirmTwice = true; $('notice').textContent = 'You have an unfinished session. Press again to leave it and start this instead.'; $('notice').hidden = false; scrollTo(0, 0); } }; let confirmTwice = false;

async function start() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (valid(o)) S = merge(fresh(), o); } catch {}
  try { run = JSON.parse(localStorage.getItem(KEY + '-run')); if (!run?.q) run = null; } catch {}
  view(); home(); $('today').disabled = true;
  addEventListener('hashchange', () => { if (!$('work').hidden) leave(); else view(); scrollTo(0, 0); });
  for (const l of document.querySelectorAll('[data-view]')) l.addEventListener('click', () => { if (!$('work').hidden) leave(); });
  try { PROB = await (await fetch('problems.json')).json(); } catch { $('notice').hidden = false; $('notice').textContent = 'The problems did not load. Check your connection and reload the page.'; return; }
  byId = Object.fromEntries(PROB.map(q => [q.id, q])); $('today').disabled = false; home();
  $('today').onclick = () => run ? begin(run) : today();
  $('justplay').onclick = () => replaceRun(() => begin({ kind: 'extra', i: 0, q: [{ t: 'game', ph: 2 }] }));
  $('playfull').onclick = () => run?.g?.f ? begin(run) : replaceRun(() => begin({ kind: 'extra', i: 0, q: [{ t: 'full', ph: 2 }] }));
  $('revnow').onclick = () => replaceRun(() => begin({ kind: 'extra', i: 0, q: due().slice(0, 10).map(id => ({ t: 'puz', id, ph: 0 })) }));
  $('ideas').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) replaceRun(() => begin({ kind: 'extra', i: 0, q: S.ideas[k] ? unseen(k, 5).map(id => ({ t: 'puz', id, ph: 1 })) : learn(idea(k)) })); };
  $('quit').onclick = leave;
  const B0 = $('board'), pt = e => { const r = B0.getBoundingClientRect(), f = v => Math.round((v * 100 - 8) / 10.5), x = f((e.clientX - r.left) / r.width), y = f((e.clientY - r.top) / r.height * 1.02); return x >= 0 && y >= 0 && x < 9 && y < 9 ? y * 9 + x : -1; };
  let down = false; const g = p => { if (p !== ghost) { ghost = p; draw(); } };
  B0.onpointerdown = e => { if (!tap) return; down = true; showCur = false; try { B0.setPointerCapture(e.pointerId); } catch {} g(pt(e)); };
  B0.onpointermove = e => { if (tap && (down || e.pointerType === 'mouse')) g(pt(e)); };
  B0.onpointerup = e => { const p = down ? pt(e) : -1; down = false; g(-1); if (p >= 0) tap?.(p); };
  B0.onpointercancel = B0.onpointerleave = () => { if (!down) g(-1); };
  B0.onblur = () => { showCur = false; draw(); }; B0.onfocus = () => { if (!down && B0.matches(':focus-visible')) { showCur = true; draw(); } };
  B0.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { const c = v => Math.max(0, Math.min(8, v)); cur = c(((cur / 9) | 0) + m[1]) * 9 + c(cur % 9 + m[0]); showCur = true; draw(); $('say').textContent = `${name(cur)}: ${['empty', 'black stone', 'white stone'][V.b[cur]]}`; e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showCur = true; tap?.(cur); } };
  $('bcopy').onclick = async () => { const t = JSON.stringify(S); $('code').value = t; try { await navigator.clipboard.writeText(t); $('bmsg').textContent = 'Copied. Keep it somewhere safe.'; } catch { $('code').select(); $('bmsg').textContent = 'Your code is in the box above. Copy it from there.'; } };
  $('brest').onclick = () => { let o = null; try { o = JSON.parse($('code').value); } catch {} if (!valid(o)) return $('bmsg').textContent = 'That does not look like a Goxira backup.'; S = merge(S, o); save(); home(); $('bmsg').textContent = 'Restored.'; };
  let sure = false; $('wipe').onclick = () => { if (!sure) { sure = true; $('bmsg').textContent = 'This erases your progress everywhere. Tap Start over again to do it.'; return; } sure = false; S = { ...fresh(), since: Date.now() }; run = null; keepRun(); save(); home(); $('bmsg').textContent = 'Everything is cleared.'; };
  window.claude?.hot?.snapshot?.(() => ({ open: !$('work').hidden }));
  const reopen = d => { if (d?.open && run) begin(run); }; window.claude?.hot?.ready ? window.claude.hot.ready(reopen) : reopen(window.claude?.hot?.data);
  connect();
}
start();
}
