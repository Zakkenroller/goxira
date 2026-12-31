/* Goxira: sessions, lessons, Atari Go and saved progress. The rules and the opponent are in go.js. */
{
const F = globalThis.Full, C = globalThis.Coach, G = globalThis.Go, { B, W, A, name } = G, $ = i => document.getElementById(i);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const day = (t = Date.now()) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const mk = (...r) => Uint8Array.from(r.join(''), c => '.XO'.indexOf(c)), E = '.........';
const at = s => (9 - +s[1]) * 9 + 'ABCDEFGHJ'.indexOf(s[0]);
const some = (n, w) => n === 1 ? `a ${w}` : `${n} ${w}s`, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, libs = n => n === 1 ? '1 liberty' : `${n} liberties`;
let PROB = [], byId = {};
/* A second press only counts once there has been time to read the warning. ask() shows it; returns true when it is confirmed. */
const twice = () => { let t = 0; return ask => { const n = Date.now(); if (t && n - t < 800) return false; if (t) { t = 0; return true; } t = n; ask(); return false; }; };

/* ---- The ideas, stage by stage ---- */
const STAGES = ['Capture', 'Survive', 'Territory'];
const IDEAS = [ /* s is the stage, 1 when left out */
  { k: 'lib', name: 'Liberties', short: 'Empty points next to a stone', ask: 'Tap every liberty of the ringed stones.', steps: [
    { say: 'The empty points directly next to a stone are its liberties. This stone has four. Tap each one.', b: mk(E, E, E, E, '....X....', E, E, E, E), t: 'E5' },
    { say: 'Stones connected along the lines are a group, and they share liberties. Diagonals don\'t count. Tap all the liberties of these two.', b: mk(E, E, E, E, '...XX....', E, E, E, E), t: 'D5' },
    { say: 'Stones at the edge have fewer liberties, and enemy stones take some away too. Tap the ones this group has left.', b: mk(E, E, E, E, E, E, E, '.O.......', '.XX......'), t: 'B1' }] },
  { k: 'cap', name: 'Capture', short: 'Fill a group\'s last liberty', ask: 'Black to play. Find the capture.', steps: [
    { say: 'The white stone has one liberty left, which is called atari. Play there to capture it.', b: mk(E, E, E, '....X....', '...XO....', '....X....', E, E, E), t: 'E5', ok: ['F5'] },
    { say: 'A group is captured all at once. These two white stones share one last liberty, so you can take both.', b: mk(E, E, E, '...XX....', '..XOO....', '...XX....', E, E, E), t: 'D5', ok: ['F5'] }] },
  { k: 'esc', name: 'Escape', short: 'Get your stones out of atari', ask: 'Your ringed stones are in atari. Save them.', steps: [
    { say: 'Now your stone is in atari. Add a stone next to it, on the open side, to get more liberties.', b: mk(E, E, E, '....O....', '...OX....', '....O....', E, E, E), t: 'E5', ok: ['F5'] },
    { say: 'You can also get out of atari by capturing an attacker. One of these white stones is in atari itself. Take it.', b: mk(E, E, E, '...XOO...', '..XOX.O..', '....O....', E, E, E), t: 'E5', ok: ['D4'] }] },
  { k: 'dbl', name: 'Double atari', short: 'Put two groups in atari at once', ask: 'Black to play. Put two white groups in atari with one move.', intro: 'A double atari puts two groups in atari with one move. White can only save one, so you get the other. Find it here.' },
  { k: 'lad', name: 'Ladder', short: 'Chase a stone to the edge', ask: 'Black to play. Capture the ringed stone in a ladder.', intro: 'In a ladder you keep putting a stone in atari as it runs, until it reaches the edge and you capture it. Here it only works from one side. Which one?' },
  { k: 'net', name: 'Net', short: 'Trap a stone without touching it', ask: 'Black to play. Trap the ringed stone in a net.', intro: 'Sometimes putting a stone in atari just helps it run. A net blocks its way out from a little further off. The move you want here doesn\'t touch the white stone.' },
  { k: 'con', s: 2, name: 'Connect', short: 'Keep your stones together', ask: 'Black to play. Connect the ringed stones.', steps: [
    { say: "Connected stones share liberties, so they're harder to capture. White is about to split these two up. Connect them.", b: mk(E, E, E, '....O....', '...X.X...', '....O....', E, E, E), t: 'D5', u: 'F5', ok: ['E5'] },
    { say: "You don't always have to fill the gap. It also works if you could capture whatever White plays there. Connect these two any way you like.", b: mk(E, E, E, E, '...X.....', '...OX....', E, E, E), t: 'D5', u: 'E4', ok: ['E6', 'E5', 'F5', 'C4', 'D3'] }] },
  { k: 'cut', s: 2, name: 'Cut', short: "Split White's stones up", ask: 'Black to play. Keep the ringed white stones apart.', steps: [
    { say: "If you cut White's stones apart, each group has to survive on its own. Play the point that keeps these two from connecting.", b: mk(E, E, E, E, '...O.....', '...XO....', '....X....', E, E), t: 'D5', u: 'E4', ok: ['E5'] }] },
  { k: 'eye', s: 2, name: 'Two eyes', short: "Make a group that can't be captured", ask: 'Black to play. Make two eyes.', steps: [
    { say: "An eye is an empty space inside your group. If a group has two separate eyes, White can't fill them both, so it can never be captured. This one has room for two. Play the move that makes them.", b: mk(E, E, E, E, E, E, '..OOOOO..', '.OXXXXXO.', '.OX...XO.'), t: 'C1', ok: ['E1'] },
    { say: 'It works the same way in the corner. Make two eyes here.', b: mk(E, E, E, E, E, 'OOO......', 'XXXO.....', '..XO.....', '.XXO.....'), t: 'A3', ok: ['A2'] }] },
  { k: 'fal', s: 2, name: 'False eyes', short: "Spot an eye that won't last", ask: "One of Black's eyes is false. Tap it.", steps: [
    { say: 'This group seems to have two eyes, but one of them is false. White can play in it and capture a stone. Tap the false eye.', b: mk(E, E, E, E, E, E, 'OOO......', 'XXXO.....', '.X.XO....'), t: 'C1', u: 'A1', ok: ['C1'] }] },
  { k: 'kil', s: 2, name: 'Vital points', short: 'Stop a group from getting two eyes', ask: 'Black to play. Stop White from making two eyes.', intro: "White needs one more move here to make two eyes. If you play on that point first, White can't live." },
  { k: 'ter', s: 3, name: 'Your points', short: 'See which points belong to whom', ask: 'This game is over. Whose point is the marked one?', choice: ['Black', 'White', 'Nobody'], steps: [
    { say: "In a full game you score a point for each of your stones on the board and each empty point only your stones surround. This game is over. Whose point is the marked one?", b: mk('...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....'), t: 'B5', a: 0 },
    { say: "Here there's a gap between the two sides. Follow the lines out from the marked point and see whose stones you run into. If you reach both colors, it's nobody's.", b: mk('...X.O...', '...X.O...', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....', '...XO....'), t: 'E9', a: 2 }] },
  { k: 'ded', s: 3, name: 'Dead stones', short: 'Tell which stones count as captured', ask: 'Suppose both players stop here. Are the ringed stones alive or dead?', choice: ['Alive', 'Dead'], intro: "When a game ends, stones that can't make two eyes come off the board as if they'd been captured. Nobody has to play it out. Are the ringed stones alive or dead?" },
  { k: 'cnt', s: 3, name: 'Counting', short: "Work out who's ahead", ask: "This game is over. Who's ahead?", choice: ['Black', 'White'], intro: "To count, add up your stones and the empty points you've surrounded. You don't need to be exact to see who's ahead, so compare the size of each side. Who's ahead here?" },
  { k: 'ctl', s: 3, name: 'Who controls it', short: 'Read the board before the game ends', ask: 'The game is still going. Who controls the marked point?', choice: ['Black', 'White', 'Not settled'], intro: "Before a game ends, some areas are already decided and some aren't. Look at how many stones each side has nearby, and whether the other side has room to live there. Who controls the marked point?" },
  { k: 'end', s: 3, name: 'When to stop', short: "Know when there's nothing left to play for", ask: 'Your turn, as Black. Keep playing or pass?', choice: ['Keep playing', 'Pass'], intro: "A game is over when neither side can gain anything. That means the borders are closed and no stones are in danger. If a border still has a gap, there are points to play for. It's your turn, as Black. Keep playing or pass?" }];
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
  while (dirty) { dirty = false; try { await remote.set({ json: JSON.stringify(S) }); sync = code ? 'code' : remote ? 'cloud' : 'local'; } catch { sync = 'stuck'; break; } }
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
    if (r.status === 410) return cancelled();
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
    if (r.status === 404) { etag = null; remote = link; push(); } else if (r.status === 410) cancelled(); else if (!r.ok) throw Error();
    else { const o = await r.json(); if (c !== code) return; take(o); remote = link; sync = 'code'; if (JSON.stringify(S) !== JSON.stringify(merge(fresh(), o.progress))) push(); }
  } catch { remote = link; sync = 'stuck'; } finally { pulling = false; }
  if (!$('home').hidden) home();
}
/* The code was cancelled, here or on another device. */
function cancelled() { setCode(null); $('cmsg').textContent = "Your sync code was cancelled, so this browser has stopped syncing. Your progress is still here."; }
function setCode(c) { code = c; etag = null; remote = null; sync = 'local'; try { c ? localStorage.setItem(KEY + '-code', c) : localStorage.removeItem(KEY + '-code'); } catch {} codeText(); syncText(); }
function codeText() { $('nocode').hidden = !!code; $('hascode').hidden = !code; $('mycode').textContent = code ? code.match(/.{5}/g).join('-') : ''; }
function codes() {
  $('codes').hidden = false; try { const c = localStorage.getItem(KEY + '-code'); if (c?.length === 20) code = c; } catch {} codeText();
  $('mkcode').onclick = () => { setCode(newCode()); $('cmsg').textContent = "Syncing is on. Enter this code on your other device."; pull(); };
  $('usecode').onclick = async () => {
    const c = tidy($('incode').value); if (c.length !== 20 || [...c].some(x => !CODES.includes(x))) return $('cmsg').textContent = "That code isn't right. It should have 20 letters and numbers.";
    $('cmsg').textContent = 'Looking for your progress…';
    try { const r = await call(c); if (r.status === 410) return $('cmsg').textContent = 'That code was cancelled. Make a new one on your other device.'; if (r.status === 404) return $('cmsg').textContent = "There's nothing saved under that code. Check for a typo."; if (!r.ok) throw Error(); setCode(c); take(await r.json()); remote = link; await push(); home(); $('incode').value = ''; $('cmsg').textContent = "Your devices are linked, and your progress from both has been combined."; } catch { $('cmsg').textContent = "Couldn't check that code. Try again in a minute."; }
  };
  $('cpcode').onclick = async () => { try { await navigator.clipboard.writeText($('mycode').textContent); $('cmsg').textContent = 'Copied.'; } catch { $('cmsg').textContent = "Couldn't copy it. You can select the code or write it down."; } };
  const offTwice = twice(); $('offcode').onclick = () => { if (!offTwice(() => { $('cmsg').textContent = "Make sure you've saved the code first. Tap again to stop syncing this browser. You won't lose any progress."; })) return; setCode(null); home(); $('cmsg').textContent = "This browser has stopped syncing."; };
  const killTwice = twice(); $('killcode').onclick = async () => {
    if (!killTwice(() => { $('cmsg').textContent = 'This stops the code working on every device. Each device keeps its own progress. Tap again to cancel the code.'; })) return;
    try { const r = await fetch('/api/sync', { method: 'DELETE', headers: { 'x-goxira-code': code } }); if (!r.ok && r.status !== 404 && r.status !== 410) throw Error(); setCode(null); home(); $('cmsg').textContent = 'The code is cancelled. Nobody can use it anymore.'; } catch { $('cmsg').textContent = "Couldn't cancel the code. Check your connection and try again."; }
  };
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
const atariGames = () => S.games.filter(g => !g.t), fiveGames = () => S.games.filter(g => g.t === 'c'), fullGames = () => S.games.filter(g => g.t === 'f');
const climb = l => l.reduce((l, g) => Math.max(1, Math.min(9, l + (g.win ? 1 : -1))), 1), level = () => climb(atariGames()), fiveLevel = () => climb(fiveGames()), fullLevel = () => climb(fullGames());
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
let V = { b: new Uint8Array(A), last: -1, ring: [], mark: [], warn: false, dead: [], who: null, own: null, best: [] }, tap = null, ghost = -1, cur = 40, showCur = false;
/* Two kinds of ring: a stone's opposite colour marks the stones being talked about, vermilion marks the last move and atari. */
const cx = p => P(p % 9), cy = p => P((p / 9) | 0), RED = 'var(--mark)', inv = c => `var(--stone-${c === B ? 'white' : 'black'})`;
const disc = (p, c) => `<circle cx="${cx(p)}" cy="${cy(p)}" r="4.85" fill="var(--stone-${c === B ? 'black' : 'white'})" stroke="var(--stone-${c === B ? 'black' : 'white'}-rim)" stroke-width=".28"/>`;
const ringAt = (p, c, r, w) => `<circle cx="${cx(p)}" cy="${cy(p)}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const square = (p, d, fill, more = '') => `<rect x="${cx(p) - d / 2}" y="${cy(p) - d / 2}" width="${d}" height="${d}" fill="${fill}" ${more}/>`;
function draw() {
  let h = '<g class="grid">';
  for (let i = 0; i < 9; i++) h += `<path d="M${P(0)} ${P(i)}H${P(8)}M${P(i)} ${P(0)}V${P(8)}"/>`; h += '</g>';
  for (const p of [20, 24, 40, 56, 60]) h += `<circle cx="${cx(p)}" cy="${cy(p)}" r=".8" fill="var(--goban-grid)"/>`;
  for (let i = 0; i < 9; i++) h += `<text x="${P(i)}" y="100.6" text-anchor="middle">${'ABCDEFGHJ'[i]}</text><text x="1.2" y="${P(i)}" text-anchor="middle" dominant-baseline="central">${9 - i}</text>`;
  for (let p = 0; p < A; p++) if (V.b[p]) h += disc(p, V.b[p]);
  /* control map: bigger squares are surer; on a stone it means the other side is likely to take it */
  if (V.own) V.own.forEach((o, p) => { const s = Math.abs(o), w = o > 0 ? B : W; if (s > .5 && V.b[p] !== w) h += square(p, 3.2 + (s - .5) * 3.6, `var(--katago-own-${w === B ? 'black' : 'white'})`, `stroke="var(--stone-${w === B ? 'black' : 'white'})" stroke-width=".25" stroke-opacity=".7"`); });
  for (const p of V.best) h += ringAt(p, 'var(--katago-best-move)', 3.6, .9);
  if (V.who) V.who.forEach((w, p) => { if (w && (!V.b[p] || V.dead.includes(p))) h += square(p, 4, `var(--katago-own-${w === B ? 'black' : 'white'})`, `stroke="var(--stone-${w === B ? 'black' : 'white'})" stroke-width=".4"`); });
  else for (const p of V.dead) h += `<path d="M${cx(p) - 2} ${cy(p) - 2}l4 4m0 -4l-4 4" stroke="${RED}" stroke-width="1.1"/>`;
  if (V.warn) for (const g of G.groups(V.b)) if (g.l.length === 1) for (const s of g.s) h += ringAt(s, RED, 5.3, .8);
  for (const p of V.ring) if (V.b[p]) h += ringAt(p, inv(V.b[p]), 2.9, .8);
  if (V.last >= 0 && V.b[V.last]) h += ringAt(V.last, V.b[V.last] === B ? 'var(--mark-on-black)' : RED, 1.7, .75);
  for (const p of V.mark) h += square(p, 3.2, RED);
  if (ghost >= 0) h += `<path d="M${P(0)} ${cy(ghost)}H${P(8)}M${cx(ghost)} ${P(0)}V${P(8)}" stroke="${RED}" stroke-width=".6"/>` + (V.b[ghost] ? '' : `<circle cx="${cx(ghost)}" cy="${cy(ghost)}" r="4.85" fill="var(--stone-black)" opacity=".55"/>`);
  if (showCur) h += `<rect x="${cx(cur) - 5.2}" y="${cy(cur) - 5.2}" width="10.4" height="10.4" fill="none" stroke="${RED}" stroke-width=".9"/>`;
  $('board').innerHTML = h;
}
/* The small line above a key-moment note: which move, where, and what it cost. */
const tag = q => { film(); $('tools').hidden = $('control').hidden = true; $('tag').hidden = !q?.mv; if (q?.mv) $('tag').textContent = `Move ${q.n} · Black ${name(q.played)}${q.k === 'big' ? ` · −${plural(Math.round(q.loss), 'point')}` : ''}`; };
const show = (b, o = {}) => { V = { b, last: -1, ring: [], mark: [], warn: false, dead: [], who: null, own: null, best: [], ...o }; draw(); };
const say = (t, mood = 'calm') => { $('say').textContent = t; $('aside').textContent = ''; $('note').dataset.mood = mood; };
/* A remark under the prompt. The prompt itself stays, so nobody loses the question. */
const aside = (t, mood) => { $('aside').textContent = t; if (mood) $('note').dataset.mood = mood; };
function acts(...list) { $('acts').replaceChildren(...list.map(([t, f, main]) => { const b = document.createElement('button'); b.textContent = t; b.type = 'button'; b.className = 'gx-btn ' + (main ? 'gx-btn-primary' : 'gx-btn-secondary'); b.onclick = f; return b; })); }

/* ---- Showing what a move leads to ---- */
let tok = 0;
/* ---- Replays ----
   Everything the app plays out goes through film(), so it can be watched slowly, paused, or stepped back and forth.
   A frame is { b, t, ...}: the board, the comment that goes with it, and anything show() takes. mood colours the note, acts swaps
   the buttons once that frame has been seen, ms overrides how long it stays, early hides the key-moment label. film() with nothing puts the controls away. */
const ICON = { back: '<path d="m15 18-6-6 6-6"/>', on: '<path d="m9 18 6-6-6-6"/>', pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>', play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>', again: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>' };
let reel = null;
function film(frames, start = 1, buttons) {
  clearTimeout(reel?.timer); reel = null; $('film').hidden = true; if (!frames) return;
  const my = tok, R = reel = { timer: 0, playing: false }, last = frames.length - 1, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let at = -1, top = -1;
  const icon = (id, name, label) => { $(id).innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`; $(id).setAttribute('aria-label', label); };
  const mine = () => reel === R && my === tok;
  const wait = f => f.ms || Math.min(5500, Math.max(2300, 1200 + f.t.length * 50));
  const queue = () => { clearTimeout(R.timer); if (R.playing && at < last) R.timer = setTimeout(() => { if (mine()) go(at + 1); }, wait(frames[at])); else R.playing = false; const end = at === last; icon('fplay', R.playing ? 'pause' : end ? 'again' : 'play', R.playing ? 'Pause' : end ? 'Play again' : 'Play'); };
  const go = i => {
    at = Math.max(0, Math.min(last, i)); const { b, t, mood, acts: list, ms, early, ...o } = frames[at]; show(b, o); say(t, mood); if (early !== undefined) $('tag').hidden = early;
    for (; top < at; top++) if (frames[top + 1].acts) acts(...frames[top + 1].acts);
    $('fcount').textContent = `${at + 1} / ${last + 1}`; $('fback').disabled = !at; $('fon').disabled = at === last; queue();
  };
  R.step = d => { if (!mine()) return; R.playing = false; go(at + d); };
  R.seek = (i, play) => { if (!mine()) return; R.playing = !!play && !calm; go(i); };
  R.toggle = () => { if (!mine()) return; if (R.playing) { R.playing = false; queue(); } else { R.playing = true; at === last ? go(0) : queue(); } };
  $('film').hidden = last < 1; icon('fback', 'back', 'Back one move'); icon('fon', 'on', 'Forward one move');
  if (buttons) acts(...buttons); top = Math.min(start, last) - 1; R.playing = !calm && start < last; go(start);
}
/* One move as a frame: who plays where, what comes off (crossed out), and an optional second sentence. */
function shot(b, ko, p, c, more = '', o = {}, said) {
  const r = G.play(b, p, c, ko); if (!r) return null; const { ring = [], ...rest } = o, n = r.cap.length;
  return { b: r.b, ko: r.ko, cap: r.cap, frame: { b: r.b, last: p, dead: r.cap, ring: ring.filter(q => r.b[q]), t: `${said || `${c === B ? 'You play' : 'White plays'} ${name(p)}`}${n ? ` and ${c === B ? 'capture' : 'captures'} ${some(n, 'stone')}` : ''}.${more ? ' ' + more : ''}`, ...rest } };
}
/* A line of moves, colours taking turns. Stops at a pass or an illegal move. */
function line(b, ko, moves, c, o = {}) {
  const out = []; for (const p of moves) { const s = p >= 0 && shot(b, ko, p, c, '', o); if (!s) break; out.push(s.frame); b = s.b; ko = s.ko; c = G.other(c); } return out;
}
const pts = pv => pv.map(s => /^pass$/i.test(s) ? -1 : (9 - +s.slice(1)) * 9 + 'ABCDEFGHJ'.indexOf(s[0]));
/* The owner of t runs and the other side keeps catching, until the stones come off. */
function chase(b, t, ko, by = B) {
  const out = [];
  for (let i = 0; i < 40; i++) {
    let best = -1, top = 1; const ring = G.group(b, t).s;
    for (const p of G.group(b, t).l) { const r = G.play(b, p, G.other(by), ko); if (r) { const n = G.group(r.b, t).l.length; if (n > top) { top = n; best = p; } } }
    if (best >= 0) { const s = shot(b, ko, best, G.other(by), '', { ring }); out.push(s.frame); b = s.b; ko = s.ko; }
    const p = G.attack(b, t, ko, 40, 1); if (p < 0) break;
    const s = shot(b, ko, p, by, '', { ring: G.group(b, t).s }); if (s.b[t] && G.group(s.b, t).l.length === 1) s.frame.t = s.frame.t.replace(/\.$/, ', which is atari.'); if (best < 0) s.frame.t = by === B ? `White can't get out, so you${s.frame.t.slice(3)}` : `You can't get out, so ${s.frame.t}`; out.push(s.frame); b = s.b; ko = s.ko; if (!b[t]) break;
  }
  return out;
}
const also = (frames, t) => { if (frames.length) frames.at(-1).t += ' ' + t; return frames; };

const rings = (b, k, t, u) => ['ter', 'cnt', 'ctl', 'end'].includes(k) ? [] : k === 'ded' ? G.group(b, t).s : k === 'con' || k === 'cut' ? [...G.group(b, t).s, ...G.group(b, u).s] : k === 'lib' || k === 'esc' ? G.group(b, t).s : t >= 0 && !['eye', 'kil', 'fal'].includes(k) ? [t] : [];
/* White's best answer to a wrong double atari: [point, what it does]. */
function undouble(b, ko, key) {
  const hit = b => G.groups(b, W).filter(g => g.l.length === 1 && G.play(b, g.l[0], B)), h = hit(b);
  if (!h.length) { const p = [key, ...G.legal(b, W, ko)].find(p => { const z = G.play(b, p, W, ko); return z && !G.legal(z.b, B, z.ko).some(m => hit(G.play(z.b, m, B, z.ko).b).length > 1); }); return [p ?? -1, `That doesn't put anything in atari.${p === undefined ? '' : ` White plays ${name(p)}, and the chance is gone.`}`]; }
  if (h.length === 1) { const x = G.rescue(b, h[0].s[0], ko); return x ? [x.p, `Only one group is in atari, so White plays ${name(x.p)} and saves it.`] : [-1, 'Only one group is in atari. You need two.']; }
  for (const p of G.legal(b, W, ko)) { const z = G.play(b, p, W, ko); if (z.cap.length || !hit(z.b).length) return [p, `White plays ${name(p)} and ${z.cap.length ? `captures ${some(z.cap.length, 'stone')}` : 'saves both groups'}.`]; }
  return [-1, 'White can get out of that.'];
}
/* Questions with buttons instead of a move. The board then shows who has what. */
function choose(q, head, onDone) {
  const my = ++tok, b = Uint8Array.from(q.b, Number), k = q.k, opts = idea(k).choice; tap = null; $('title').textContent = head; tag();
  const base = { mark: k === 'ter' || k === 'ctl' ? [q.t] : [], ring: k === 'ded' ? G.group(b, q.t).s : [] };
  show(b, base); say(q.say || idea(k).ask, 'think');
  acts(...opts.map((o, i) => [o, () => {
    if (my !== tok) return; const ok = i === q.a, head = ok ? 'Yes. ' : `No, ${['ter', 'ctl'].includes(k) ? (q.a === 2 ? (k === 'ter' ? "it's nobody's" : "it's not settled") : `it's ${opts[q.a]}'s`) : k === 'ded' ? `they're ${opts[q.a].toLowerCase()}` : k === 'cnt' ? `${opts[q.a]} is ahead` : q.a ? 'you can pass' : "there's more to play for"}. `;
    let t = '', o2 = {};
    if (k === 'ter') { const s = F.score(b, new Array(A).fill(0), 0); o2 = { who: s.who }; t = q.a === 2 ? 'You can reach both Black and White from there, so neither side gets it.' : `Only ${opts[q.a]}'s stones surround that area.`; }
    else if (k === 'cnt') { const s = F.score(b, new Array(A).fill(0), 0); o2 = { who: s.who }; t = `Black has ${s.black} points and White has ${s.white}.`; }
    else if (k === 'ded') t = q.a ? "They can't make two eyes, even if they move first, so they count as captured." : 'They have two eyes, so they can never be captured.';
    else if (k === 'ctl') { o2 = { own: [...q.own].map(c => ({ B: .95, b: .6, W: -.95, w: -.6 }[c] || 0)) }; t = q.a === 2 ? 'Whoever plays there first will probably get it. The squares show what each side has so far.' : `Even if ${opts[1 - q.a]} plays there first, the engine expects ${opts[q.a]} to keep it. The squares show who controls what.`; }
    else { o2 = q.a ? { who: F.score(b, new Array(A).fill(0), 0).who } : { best: [q.ok[0]] }; t = q.a ? 'Every border is closed and nothing is in danger.' : `There are about ${plural(q.gain, 'point')} to play for at ${name(q.ok[0])}.`; }
    show(b, { ...base, ...o2 }); say(head + t, ok ? 'glad' : 'oops'); acts(['Next', () => { if (my === tok) onDone(ok); }, 1]);
  }]));
}
function puzzle(q, head, onDone, stop) {
  if (idea(q.k)?.choice) return choose(q, head, onDone);
  const my = ++tok, b0 = Uint8Array.from(q.b, Number), k = q.k, ko0 = q.ko ?? -1; let bad = 0, busy = false, got = [];
  const own = k === 'missed' || k === 'danger' || k === 'big', target = q.t >= 0 ? q.t : -1, ring = target >= 0 ? rings(b0, k, target, q.u) : q.ring || [];
  $('title').textContent = head; tag(q);
  const ask = own ? (k === 'big' ? `You played ${name(q.played)}, marked with a cross. ${q.sort === 'lost' ? 'Find a move that saves the ringed stones.' : q.sort === 'missed' ? 'Find a move that attacks the ringed stones.' : `Find a bigger move. ${q.where ? `Try the ${q.where}.` : 'It could be anywhere on the board.'}`}` : k === 'missed' ? 'The ringed white stones are in atari. Capture them.' : `You played ${name(q.played)}, marked with a cross. Find a move that keeps ${q.ring.length ? 'the ringed stones' : 'your stones'} safe.`) : q.say || idea(k).ask;
  const reset = () => { film(); busy = false; show(b0, { ring, mark: got, dead: own ? [q.played] : [] }); };
  const ends = () => [[stop ? 'Next key moment' : 'Next', () => { if (my === tok) onDone(!bad); }, 1], ...(stop ? [['Stop here', () => { if (my === tok) stop(); }]] : [])];
  const finish = () => { tap = null; acts(...ends()); }, first = { b: b0, ring, t: 'The position before this move.' };
  const reveal = () => { bad++; busy = true; film(); acts(); if (k === 'lib') { got = q.ok.slice(); reset(); say(`${q.ok.length === 1 ? 'There was one liberty' : `There were ${q.ok.length} liberties`}.`, 'calm'); return finish(); } win(q.ok[0], true); };
  const hint = () => acts(['Show me', reveal]);
  function win(p, shown) {
    busy = true; tap = null; const yes = shown ? `The answer is ${name(p)}. ` : 'Yes. ', play = f => film([first, ...f.map(x => ({ mood: 'glad', ...x }))], 1, ends());
    if (k === 'fal') {
      const s = shot(b0, -1, p, W, 'That leaves Black with one real eye.'); return play([{ b: b0, mark: [p], t: `${shown ? `It's ${name(p)}. ` : 'Yes. '}Watch what White can do there.` }, s.frame]);
    }
    const r = G.play(b0, p, B, ko0), me = t => ({ b: r.b, last: p, dead: r.cap, ring: k === 'con' || k === 'cut' ? rings(r.b, k, target, q.u) : r.b[target] && k !== 'eye' && k !== 'kil' ? [target] : [], t: yes + t });
    if (k === 'con') return play([me("White can't cut these stones apart now.")]);
    if (k === 'cut') return play([me("White can't connect these stones now.")]);
    if (k === 'eye' || k === 'kil') {
      /* let White try the moves that still need an answer */
      const safe = k === 'eye' ? 'lives' : 'dies', open = k === 'eye' ? 'dies' : 'lives', room = G.inside(b0, target), out = []; let z = r;
      while (out.length < 6 && z.b[target]) {
        const w = room.find(m => { const y = !z.b[m] && G.play(z.b, m, W, z.ko); return y && y.b[target] && G.fate(y.b, target, W, -1, room) === open; }); if (w === undefined) break;
        const y = shot(z.b, z.ko, w, W), ans = G.decide(y.b, target, B, safe, y.ko, room); if (ans < 0) break;
        const s = shot(y.b, y.ko, ans, B); out.push(y.frame, s.frame); z = s;
      }
      const sum = k === 'kil' ? "White can't make two eyes, so the group is dead." : G.settled(z.b, target) ? "You have two eyes. White can't capture this group." : "White can't stop you from making two eyes.";
      return play(out.length ? [me(k === 'eye' ? 'Watch White try to stop you.' : 'Watch White try to live.'), ...also(out, sum)] : [me(sum)]);
    }
    if (r.cap.length && k !== 'big') return play([me(k === 'esc' ? 'You captured the attacker, so your stones are safe.' : `That captures ${plural(r.cap.length, 'stone')}.`)]);
    if (k === 'esc') return play([me(`Your stones have ${libs(G.group(r.b, target).l.length)} now, and White can't catch them.`)]);
    if (k === 'big') return play([me(`That's about ${plural(Math.round(q.loss), 'point')} better than ${name(q.played)}.`)]);
    if (k === 'danger') return play([me("White can't capture anything by force now.")]);
    if (k === 'dbl') {
      const h = G.groups(r.b, W).filter(g => g.l.length === 1); let z = null, m = -1;
      for (const g of h) { const c = G.play(r.b, g.l[0], W, r.ko); if (c && (!z || G.group(c.b, g.l[0]).l.length > G.group(z.b, m).l.length)) { z = c; m = g.l[0]; } }
      const at = z || r, e = G.groups(at.b, W).find(g => g.l.length === 1 && G.play(at.b, g.l[0], B, at.ko)), out = [me('Both groups are in atari.')];
      if (z) out.push(shot(r.b, r.ko, m, W, e ? 'That saves one group.' : '').frame); if (e) out.push(shot(at.b, at.ko, e.l[0], B, 'White could only save one.').frame);
      return play(out);
    }
    play([me(k === 'lad' ? "Here's how the ladder plays out." : "Here's what happens if White runs."), ...also(chase(r.b, target, r.ko), k === 'lad' ? 'White kept running into atari until it reached the edge.' : 'White had no way out.')]);
  }
  function miss(p, c, reply = -1) {
    bad++; busy = true; const r = G.play(b0, p, B, ko0), ring = target >= 0 && r.b[target] ? rings(r.b, k, target, q.u) : [];
    let t = '', w = -1;
    if (k === 'cap' || k === 'missed') { const x = G.rescue(r.b, k === 'cap' ? target : q.ring[0], r.ko); w = x ? x.p : -1; t = `That doesn't capture anything. ${x ? `White plays ${name(w)} and gets ${x.safe ? 'away' : 'out of atari'}.` : 'Look for a white group with one liberty left.'}`; }
    else if (k === 'con') { w = G.severs(r.b, target, q.u, r.ko, 7); if (w === A) w = -1; t = w < 0 ? 'White can still keep these stones apart.' : `White plays ${name(w)} and cuts you apart.`; }
    else if (k === 'cut') { w = G.joins(r.b, target, q.u, r.ko, 5); const z = w >= 0 && G.play(r.b, w, W, r.ko); t = z && G.group(z.b, target).s.includes(q.u) ? `White plays ${name(w)} and connects.` : w < 0 ? 'White can still connect.' : `White plays ${name(w)}, and you can't keep the stones apart.`; }
    else if (k === 'eye') { w = r.b[target] ? G.decide(r.b, target, W, 'dies', r.ko) : -1; t = w < 0 ? "You can't make two eyes after that." : `White plays ${name(w)}, and now you can't make two eyes.`; }
    else if (k === 'kil') { w = r.b[target] ? G.decide(r.b, target, W, 'lives', r.ko) : -1; t = w < 0 ? 'White can still live after that.' : `White plays ${name(w)} and makes two eyes.`; }
    else if (k === 'big') { w = p === q.played ? q.pv?.[0] ?? -1 : reply; t = p === q.played ? "That's the move you played in the game. Try somewhere else." : c ? `${w >= 0 ? `White would play ${name(w)} next. ` : ''}That's about ${plural(Math.max(1, Math.round(c)), 'point')} worse than the best move. ${q.where ? `Try the ${q.where}.` : 'Look for something bigger.'}` : "There's a better move than that."; }
    else if (k === 'dbl') [w, t] = undouble(r.b, r.ko, q.ok[0]);
    else if (k === 'esc') { w = G.attack(r.b, target, r.ko, 40, 2); t = G.group(r.b, target).l.length === 1 ? `Your stones are still in atari, so White captures them at ${name(w)}.` : `White plays ${name(w)} and can still catch them.`; }
    else if (k === 'danger') { const d = G.doomed(r.b, B, r.ko, 16)[0]; if (d) { w = G.attack(r.b, d.s[0], r.ko, 16, 0); t = `White plays ${name(w)}, and you can't save ${d.s.length === 1 ? 'that stone' : 'those stones'}.`; } else t = "That isn't it."; }
    else { w = G.defend(r.b, target, r.ko, 40, 1); t = w > 0 ? `White plays ${name(w)} and gets away.` : 'White can still get away.'; }
    const z = w >= 0 && G.play(r.b, w, W, r.ko), me = { b: r.b, last: p, dead: r.cap, ring, mood: 'oops' };
    const split = t.match(/^(That doesn't [^.]*\.) (White .*)$/), pre = split ? ' ' + split[1] : ''; if (z && split) t = split[2];
    film([first, ...(z ? [{ ...me, t: `You played ${name(p)}.${pre}` }, { b: z.b, last: w, dead: z.cap, ring: ring.filter(s => z.b[s]), t, mood: 'oops' }] : [{ ...me, t }])], 1, [['Try again', () => { reset(); say(ask); hint(); }, 1], ['Show me', reveal]]);
  }
  tap = p => {
    if (busy) return;
    if (k === 'lib') {
      if (got.includes(p)) return;
      if (q.ok.includes(p)) { got.push(p); reset(); if (got.length === q.ok.length) { busy = true; say(got.length === 1 ? "That's the only one." : `That's all ${got.length} of them.`, 'glad'); finish(); } else aside(`${got.length} found so far.`, 'calm'); }
      else { bad++; aside((b0[p] ? "There's a stone there, so it isn't a liberty." : `${name(p)} isn't directly next to the ringed ${G.group(b0, q.t).s.length > 1 ? 'stones' : 'stone'}. Diagonals don't count.`) + (got.length ? ` ${got.length} found so far.` : ''), 'oops'); }
      return;
    }
    if (k === 'fal') { if (q.ok.includes(p)) return win(p); bad++; return aside(b0[p] ? "That's a stone. Tap one of the empty points inside the group." : p === q.u ? "That one's real. White can't play there and capture anything." : "That isn't an eye. Look for empty points with black stones on every side.", 'oops'); }
    const r = G.play(b0, p, B, ko0); if (!r) { aside(b0[p] ? "There's already a stone there." : "You can't play there. Your stone would have no liberties.", 'oops'); return; }
    let ok = q.ok.includes(p);
    if (!ok && (k === 'lad' || k === 'net')) ok = G.defend(r.b, target, r.ko, 40, 1) < 0;
    if (!ok && k === 'esc') ok = G.group(r.b, target).l.length > 1 && G.attack(r.b, target, r.ko, 40, 2) < 0;
    if (!ok && k === 'big' && p !== q.played) {
      busy = true; acts(); show(r.b, { last: p, ring }); say('Checking that move…', 'think');
      return Promise.all([F.analyze(q.mv, 100, q.komi), F.analyze([...q.mv, p], 100, q.komi)]).then(([x, y]) => { if (my !== tok) return; const c = F.cost(x, y); c <= Math.max(2, q.loss * .35) ? win(p) : miss(p, c, y.moves[0]?.p ?? -1); }, () => { if (my === tok) miss(p); });
    }
    ok ? win(p) : miss(p);
  };
  reset(); say(ask, 'think'); hint();
}

/* A key moment starts by replaying the person's own game up to the move in question. */
function recap(q, head, onDone, stop) {
  ++tok; tap = null; $('title').textContent = head; tag(q);
  const p = q.played, n = q.mv.length, frames = [], big = q.k === 'big', fix = () => puzzle(q, head, onDone, stop);
  /* the game so far; the replay starts ten moves back, but Back goes all the way to the first move */
  let b = big ? new Uint8Array(A) : opening(), ko = -1; frames.push({ b, t: 'The start of your game.', ms: 1500, early: true });
  for (const [i, m] of q.mv.entries()) { if (m < 0) { ko = -1; frames.push({ b, t: `Move ${i + 1}. ${i % 2 ? 'White' : 'You'} passed.`, ms: 1500, early: true }); continue; } const s = shot(b, ko, m, i % 2 ? W : B, '', {}, `Move ${i + 1}. ${i % 2 ? 'White' : 'You'} played ${name(m)}`); if (!s) break; s.frame.t = s.frame.t.replace(/ and captures? /, ' and captured '); frames.push({ ...s.frame, ms: 1500, early: true }); b = s.b; ko = s.ko; }
  const b0 = Uint8Array.from(q.b, Number), r = G.play(b0, p, B, q.ko), key = frames.length, from = Math.max(0, key - 11), view = { b: r.b, last: p, dead: r.cap, mood: 'think', early: false };
  let why = [];
  if (big) {
    frames.push({ ...view, ring: q.ring, t: `You played ${name(p)}. The engine thinks it cost you about ${plural(Math.round(q.loss), 'point')}${q.where ? `, mostly around the ${q.where}` : ''}.` });
    why = also(line(r.b, r.ko, q.pv, W, { ring: q.ring, mood: 'oops' }), q.sort === 'lost' ? 'The engine expects you to lose the ringed stones after this. A better move would have saved them.' : q.sort === 'missed' ? 'You could have captured the ringed white stones. The engine expects them to live now.' : 'This is what the engine expects next. White gets to the bigger points first.');
  } else if (q.k === 'missed') frames.push({ ...view, ring: q.ring, t: `You played ${name(p)}, but the ringed white stones were in atari. You could have captured them.` });
  else {
    frames.push({ ...view, t: `You played ${name(p)}. That let White capture some of your stones.` });
    const s = shot(r.b, r.ko, q.w, W, '', { ring: r.b[q.at] ? G.group(r.b, q.at).s : [] }); if (s) why = also([s.frame, ...(s.b[q.at] ? chase(s.b, q.at, s.ko, W) : [])].map(f => ({ ...f, mood: 'oops' })), 'White captures your stones whatever you do. (White may have missed this in your game.)');
  }
  const again = [[big || q.k === 'danger' ? 'Try a better move' : 'Go back and capture', fix, 1]];
  frames[key].acts = why.length ? [['Show me why', () => { frames[key].acts = null; film([...frames, ...why.map(f => ({ ...f, early: false }))], key + 1, again); }, 1]] : again;
  film(frames, from, [['Skip to the key moment', () => reel?.seek(key)]]);
}

/* Puts key moments in the review pile and returns their ids. The oldest finished ones make room. */
function keep(at, list) {
  const ids = list.map((q, i) => { const id = `m${at}${i ? '-' + (i + 1) : ''}`; S.cards[id] = { step: 0, due: day() + 1, at: at + i, q: { id, t: -1, ...q } }; return id; });
  const own = Object.entries(S.cards).filter(([i]) => i[0] === 'm').sort((x, y) => (y[1].step > 3) - (x[1].step > 3) || x[1].at - y[1].at); while (own.length > 90) delete S.cards[own.shift()[0]];
  return ids;
}
const seeKept = n => !n || !run ? 'Next' : n > 1 ? `See ${n} key moments` : 'See the key moment';

/* ---- Atari Go ---- */
const opening = () => mk(E, E, E, '...OX....', '...XO....', E, E, E, E);
function atari(onDone, goal = 1) {
  const five = goal > 1, my = ++tok, lv = five ? fiveLevel() : level(), seq = [], got = { [B]: 0, [W]: 0 }; let b = opening(), ko = -1, turn = true, n = 0, mv = [];
  if (run?.g?.lv === lv && run.g.mv && !run.g.f && (run.g.goal || 1) === goal) { Object.assign(got, run.g.got); mv = run.g.mv.slice(); b = Uint8Array.from(run.g.b, Number); ko = run.g.ko; n = run.g.n; seq.push(...run.g.seq.map(s => ({ ...s, b: Uint8Array.from(s.b, Number) }))); }
  const store = () => { if (run) { run.g = { lv, goal, got, mv, b: [...b].join(''), ko, n, seq: seq.map(s => ({ ...s, b: [...s.b].join('') })) }; keepRun(); } };
  let warn; try { warn = localStorage.getItem(KEY + '-warn'); } catch {} warn = warn ? warn === '1' : lv < 3;
  $('title').textContent = `${five ? 'Capture Five' : 'Atari Go'}, level ${lv}`; tag(); const tally = () => five && (got[B] || got[W]) ? ` You've captured ${got[B]}, White ${got[W]}.` : '';
  const view = l => show(b, { last: l, warn }), buttons = () => acts([warn ? 'Hide atari rings' : 'Show atari rings', () => { warn = !warn; try { localStorage.setItem(KEY + '-warn', warn ? '1' : '0'); } catch {} view(V.last); buttons(); }], ['Resign', () => { if (turn) end(false, 0, true); }]);
  function end(win, k, gaveUp) {
    turn = false; tap = null; const id = stamp(); S.games.push({ at: id, lv, win, n, mv, ...(five ? { t: 'c' } : {}) });
    if (run) delete run.g;
    const kept = keep(id, G.turningPoints(seq, win, 3, five).map(t => ({ k: t.kind, b: [...t.b].join(''), ko: t.ko, played: t.played, ok: t.ok, ring: t.ring, w: t.w, at: t.at, mv: mv.slice(0, t.i * 2), n: t.i * 2 + 1 })));
    save(); const to = five ? fiveLevel() : level();
    say(gaveUp ? 'You resigned.' : win ? `${five && k ? `You captured ${got[B]} stones to White's ${got[W]}, so you win.` : k ? `You captured ${plural(k, 'stone')}, so you win.` : 'White has nowhere left to play, so you win.'}${to > lv ? ` You'll play level ${to} next.` : ''}` : `${five ? `White captured ${got[W]} stones to your ${got[B]} and wins.` : `White captured ${plural(k, 'stone')} and wins.`}${to < lv ? ` You'll play level ${to} next.` : ''}`, win ? 'glad' : 'oops');
    acts([seeKept(kept.length), () => { if (my === tok) onDone(kept, win); }, 1]);
  }
  async function white() {
    turn = false; await sleep(420); if (my !== tok) return;
    const p = G.pick(b, W, lv, ko); if (p < 0) return end(true, 0);
    const r = G.play(b, p, W, ko); n++; mv.push(p);
    if (r.cap.length) { show(b, { dead: r.cap }); say(`White plays ${name(p)}…`, 'oops'); await sleep(900); if (my !== tok) return; got[W] += r.cap.length; if (got[W] >= goal) { b = r.b; show(b, { last: p }); return end(false, r.cap.length); } }
    b = r.b; ko = r.ko; turn = true; store(); view(p); say(`White played ${name(p)}${r.cap.length ? ` and captured ${some(r.cap.length, 'stone')}` : ''}. Your turn.${tally()}`, r.cap.length ? 'oops' : 'think');
    if (!G.legal(b, B, ko).length) end(false, 0, true);
  }
  tap = p => {
    if (!turn) return;
    const r = G.play(b, p, B, ko); if (!r) return aside(b[p] ? "There's already a stone there." : p === ko ? "You can't take back right away. That's the ko rule. Play somewhere else first." : "You can't play there. Your stone would have no liberties.", 'oops');
    seq.push({ b, ko, p }); n++; mv.push(p); b = r.b; ko = r.ko;
    got[B] += r.cap.length; if (got[B] >= goal) { show(b, { last: p }); return end(true, r.cap.length); }
    view(p); say(r.cap.length ? `You captured ${some(r.cap.length, 'stone')}. White is thinking…` : 'White is thinking…', r.cap.length ? 'glad' : 'think'); white();
  };
  view(-1); buttons(); say(n ? `Your game is still here. Your turn, as Black.${tally()}` : `You're Black and you go first. ${five ? 'The first to capture five stones wins, so you can give up one or two to save more.' : 'The first capture wins.'}${warn ? ' A red ring means a stone is in atari.' : ''}`, 'think');
}

/* ---- A full 9×9 game ---- */
async function fullGame(onDone) {
  const my = ++tok, lv = fullLevel(), k = F.komi(lv), kept0 = run?.g?.f && run.g.lv === lv; let mv = kept0 ? run.g.mv.slice() : [], ev = [], st = F.replay(mv), turn = false; tap = null;
  $('title').textContent = `Full game, level ${lv}`; tag(); show(st.b, { last: mv.at(-1) ?? -1 });
  const live = () => my === tok, store = () => { if (run) { run.g = { f: 1, lv, mv, backs }; keepRun(); } };
  const broke = e => { if (!live()) return; turn = false; tap = null; say(`Something went wrong with the engine. ${e.message} Your game is saved.`, 'oops'); acts(['Try again', () => { if (live()) fullGame(onDone); }, 1]); };
  const caps = () => { let b = 0, w = 0; for (let i = 0, s = [new Uint8Array(A), -1]; i < mv.length; i++) { if (mv[i] < 0) { s[1] = -1; continue; } const r = G.play(s[0], mv[i], i % 2 ? W : B, s[1]); i % 2 ? w += r.cap.length : b += r.cap.length; s = [r.b, r.ko]; } return b || w ? ` Captures: you ${b}, White ${w}.` : ''; };
  const look = v => { const n = mv.length; if (!ev[n]) ev[n] = F.analyze(mv.slice(), v, k); return ev[n]; };
  /* Two switches, remembered on this device and on by default for the first levels: the coach, and the map of who controls what. */
  const pref = (n, d) => { try { const v = localStorage.getItem(KEY + n); return v ? v === '1' : d; } catch { return d; } }, keepPref = (n, v) => { try { localStorage.setItem(KEY + n, v ? '1' : '0'); } catch {} };
  let shape = 0, coach = pref('-coach', lv < 4), map = pref('-map', lv < 4), seen = null, hints = 0, backs = kept0 ? run.g.backs || 0 : 0;
  const board = (o = {}) => show(st.b, { last: mv.at(-1) ?? -1, own: map ? seen : null, ...o });
  const meter = () => {
    $('control').hidden = !map || !seen; if ($('control').hidden) return; const c = C.control(seen);
    $('ctext').textContent = `You ${c.b} · not settled ${c.open} · White ${c.w}`; $('cbar').innerHTML = [c.b, c.open, c.w].map((n, i) => `<i class="${['b', 'o', 'w'][i]}" style="flex:${n || .001}"></i>`).join('');
  };
  const update = async () => { const n = mv.length; try { const x = await look(64); if (live() && mv.length === n) { seen = n > 3 ? x.own : null; /* nobody controls anything on a nearly empty board */ if (map) { V.own = seen; draw(); } meter(); } } catch {} };
  const tools = on => {
    $('tools').hidden = !on; if (!on) return; const sw = (t, v, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'switch'; b.textContent = t; b.setAttribute('aria-pressed', v); b.onclick = f; return b; };
    $('tools').replaceChildren(sw('Coach', coach, () => { coach = !coach; keepPref('-coach', coach); tools(1); }), sw('Show who controls what', map, () => { map = !map; keepPref('-map', map); V.own = map ? seen : null; draw(); meter(); tools(1); }));
  };
  const mine = (t, mood = 'think') => {
    turn = true; hints = 0; const hot = coach ? G.groups(st.b, B).filter(g => g.l.length === 1 && G.play(st.b, g.l[0], W)) : [];
    if (hot.length) { t += ` The ringed ${hot.length > 1 || hot[0].s.length > 1 ? 'stones are' : 'stone is'} in atari.`; board({ ring: hot.flatMap(g => g.s) }); }
    say(t, mood); update(); tools(1);
    acts(['Hint', hint], ['Pass', () => { if (turn) move(-1); }], ['Resign', () => { if (turn) end(null); }]);
  };
  const hint = async () => {
    if (!turn) return; const n = mv.length; if (!hints) say('Looking…', 'think');
    try { const x = await look(64); if (!live() || !turn || mv.length !== n) return; if (hints++) { const z = C.best(st.b, st.ko, x); say(z.text); board({ best: z.at }); } else say(`${C.hint(st.b, st.ko, x)}${x.moves[0]?.p >= 0 ? ' Press Hint again to see the move.' : ''}`); } catch {}
  };
  acts(); say('Loading the engine…', 'think');
  try { await F.load(n => { if (live()) say(`Downloading the engine (${(n / 1e6).toFixed(1)} of 4.1 MB). You only need to do this once.`, 'think'); }); } catch (e) { return broke(e); }
  if (!live()) return;
  async function white(remark = '') {
    turn = false; acts(); say(remark || 'White is thinking…', remark ? 'glad' : 'think'); const t0 = Date.now();
    try {
      const a = await look(64), p = F.choose(a, st.b, W, st.ko, lv, mv.at(-1) ?? 0); await sleep(Math.max(0, (remark ? 900 : 350) - (Date.now() - t0))); if (!live()) return;
      mv.push(p); st = F.replay(mv); store(); board();
      if (p < 0 && mv.at(-2) === -1) return count();
      mine(p < 0 ? "White passed. If you don't see anything left to play for, pass too and we'll count the score." : `${remark ? remark + ' ' : ''}White played ${name(p)}. Your turn.${caps()}`);
    } catch (e) { broke(e); }
  }
  function move(p) {
    if (!turn) return;
    if (p >= 0) { if (!G.play(st.b, p, B, st.ko)) return aside(st.b[p] ? "There's already a stone there." : p === st.ko ? "You can't take back right away. That's the ko rule. Play somewhere else first." : "You can't play there. Your stone would have no liberties.", 'oops'); }
    coach ? check(p) : commit(p);
  }
  function commit(p, remark) { mv.push(p); st = F.replay(mv); store(); board(); if (p < 0 && mv.at(-2) === -1) return count(); white(remark); }
  /* With the coach on, a move is looked at before White answers. Only a clear mistake, confirmed by a longer look, gets a warning. */
  async function check(p) {
    turn = false; acts(); const before = st, n = mv.length, trial = [...mv, p], after = F.replay(trial), wall = C.limit(lv); show(after.b, { last: p, own: map ? seen : null }); say('Checking your move…', 'think');
    let x, y, c;
    try {
      x = await look(64); ev[n + 1] = F.analyze(trial, 64, k); y = await ev[n + 1]; c = F.cost(x, y);
      if (c > wall * .8) { ev[n] = F.analyze(mv.slice(), 160, k); ev[n + 1] = F.analyze(trial, 160, k); x = await ev[n]; y = await ev[n + 1]; c = F.cost(x, y); }
    } catch (e) { return live() && broke(e); }
    if (!live()) return; const passed = p < 0 && mv.at(-1) === -1;
    if (c < (p < 0 ? 2.5 : wall) || x.moves[0].p < 0 || x.moves[0].p === p) return commit(p, C.praise(before.b, before.ko, p, x, c));
    const w = C.blame(before.b, before.ko, p, x, y, n); if (w.triangle && !shape++) w.text += ' It also makes an empty triangle. Those three stones would have more liberties in a line.'; const warn = () => {
      show(after.b, { last: p, own: map ? seen : null, ring: w.ring.filter(q => after.b[q]) }); say(`${w.text} ${p < 0 ? `Passing now costs about ${plural(Math.round(c), 'point')}.` : `The move costs about ${plural(Math.round(c), 'point')}.`}`, 'oops');
      acts(...choices(true));
    };
    const choices = more => [['Take it back', () => { if (!live()) return; film(); backs++; ev.length = n + 1; board(); mine(p < 0 ? 'OK, it\'s still your turn.' : `OK, it's your turn again. Look ${C.place(x.moves[0].p)}.`); }, 1], ...(p < 0 || !more ? [] : [['Show me why', why]]), [passed ? 'Pass and count' : p < 0 ? 'Pass anyway' : 'Keep it', () => { if (live()) { film(); commit(p); } }]];
    const why = () => {
      const ring = w.ring.filter(q => after.b[q]), rest = also(line(after.b, after.ko, pts((y.moves[0]?.pv || []).slice(0, 5)), W, { ring, mood: 'oops' }), 'This is how the engine expects it to go.');
      film([{ b: before.b, last: mv.at(-1) ?? -1, t: 'The position before your move.' }, { b: after.b, last: p, ring, own: map ? seen : null, t: `You played ${name(p)}. ${w.text}`, mood: 'oops' }, ...rest], 2, choices(false));
    };
    warn();
  }
  async function count() {
    turn = false; acts(); tools(0); $('control').hidden = true; say('Counting…', 'think');
    try {
      const a = await F.analyze(mv.slice(), 100, k), s = F.score(st.b, a.own, k); if (!live()) return; show(st.b, { who: s.who, dead: s.dead });
      const n = v => String(v).replace('.5', '½');
      say(`${s.lead > 0 ? 'You win' : 'White wins'} by ${n(Math.abs(s.lead)).replace(/^0/, '')}. You have ${plural(s.black, 'point')}. White has ${s.white}, plus ${n(k).replace(/^0/, '')} for going second.${s.dead.length ? ' Stones marked with a square count as captured.' : ''}`, s.lead > 0 ? 'glad' : 'calm');
      acts(['Finish', () => { if (live()) end(s.lead); }, 1], ["That's not right, keep playing", () => { if (live()) { board(); mv.length % 2 ? white() : mine("OK, keep playing. Capture the stones you disagree about, then pass again."); } }]);
    } catch (e) { broke(e); }
  }
  async function end(lead) {
    turn = false; tap = null; tools(0); $('control').hidden = true; const win = lead !== null && lead > 0, at = stamp(); acts(); say('Looking for your biggest mistakes…', 'think');
    const o = { at, lv, win, n: mv.length, mv, t: 'f', s: lead, ...(backs ? { back: backs } : {}) }; S.games.push(o); if (run) { delete run.g; keepRun(); } let kept = [];
    try {
      const v = await Promise.all(ev.map(e => e?.catch(() => null))), rank = [];
      for (let i = 0; i < mv.length; i += 2) if (mv[i] >= 0 && v[i] && v[i + 1]) rank.push([F.cost(v[i], v[i + 1]), i]);
      rank.sort((x, y) => y[0] - x[0]); const top = [], list = [];
      /* look harder at the likeliest mistakes, then keep the worst three that are not about the same moment */
      for (const [c, i] of rank.slice(0, 6)) { if (c < 4) break; const x = await F.analyze(mv.slice(0, i), 160, k), y = await F.analyze(mv.slice(0, i + 1), 160, k), z = F.cost(x, y); if (!live()) return save(); if (z > (win ? 8 : 4)) top.push({ z, i, x, y }); }
      const pt = s => /^pass$/i.test(s) ? -1 : (9 - +s.slice(1)) * 9 + 'ABCDEFGHJ'.indexOf(s[0]);
      for (const { z, i, x, y } of top.sort((p, q) => q.z - p.z)) {
        if (list.length > 2) break; if (list.some(q => Math.abs(q.n - 1 - i) < 5)) continue;
        const r = F.replay(mv.slice(0, i)), after = await F.analyze([...mv.slice(0, i), x.moves[0].p], 100, k), d = F.difference(r.b, after.own, y.own), sort = d.lost.length ? 'lost' : d.missed.length ? 'missed' : 'big';
        const ok = x.moves.filter((m, j) => m.p >= 0 && m.p !== mv[i] && (!j || (m.visits >= 6 && x.moves[0].lead - m.lead < Math.max(1.5, z * .2)))).map(m => m.p);
        if (ok.length) list.push({ k: 'big', b: [...r.b].join(''), ko: r.ko, played: mv[i], ok, ring: sort === 'lost' ? d.lost : sort === 'missed' ? d.missed : [], sort, where: d.where, loss: z, pv: (y.moves[0]?.pv || []).slice(0, 5).map(pt), mv: mv.slice(0, i), n: i + 1, komi: k });
      }
      kept = keep(at, list.sort((p, q) => p.n - q.n));
    } catch {}
    save(); if (!live()) return; const to = fullLevel(), t = to !== lv ? ` You'll play level ${to} next.` : '';
    say((lead === null ? 'You resigned.' : win ? `You won by ${String(lead).replace(".5", "½").replace(/^0/, "")} points.` : `White won by ${String(-lead).replace(".5", "½").replace(/^0/, "")} points.`) + t + (kept.length ? '' : " There weren't any big mistakes to review."), win ? 'glad' : 'calm');
    acts([seeKept(kept.length), () => { if (live()) onDone(kept, win); }, 1]);
  }
  tap = move;
  if (mv.length > 1 && mv.at(-1) === -1 && mv.at(-2) === -1) count(); else if (mv.length % 2) white();
  else mine(mv.length ? 'Your game is still here. Your turn, as Black.' : "You're Black and you go first. You score a point for each of your stones on the board and each empty point you've surrounded." + (map ? ' After a few moves, squares will show who controls each point. Bigger ones are more certain.' : ''));
}

/* ---- A session is a list of small steps ---- */
const PH = ['Review', 'Learn', 'Play', 'Fix'];
const nextIdea = () => IDEAS.find(i => !S.ideas[i.k]);
const unseen = (k, n) => { const t = new Set(S.tries.map(x => x.i)), all = PROB.filter(q => q.k === k), f = all.filter(q => !t.has(q.id)); return (f.length >= n ? f : [...f, ...all.filter(q => t.has(q.id)).sort(() => Math.random() - .5)]).slice(0, n).map(q => q.id); };
function learn(i) {
  const L = [], demo = i.steps ? 0 : 1, ids = unseen(i.k, 4 + demo);
  if (i.steps) i.steps.forEach((_, s) => L.push({ t: 'demo', k: i.k, s, ph: 1 })); else L.push({ t: 'demo', k: i.k, id: ids.shift(), ph: 1 });
  ids.forEach(id => L.push({ t: 'puz', id, ph: 1 })); L.push({ t: 'learnt', k: i.k, ph: 1 }); return L;
}
/* How a topic is going: puzzles solved at the latest try, and the share right first time lately. */
function topic(k) { const last = new Map(), all = PROB.filter(q => q.k === k); for (const t of S.tries) if (byId[t.i]?.k === k) last.set(t.i, t.ok); const r = S.tries.filter(t => byId[t.i]?.k === k).slice(-8); return { all: all.length, solved: [...last.values()].filter(Boolean).length, rate: r.length ? r.filter(t => t.ok).length / r.length : null, n: r.length }; }
/* Ten puzzles. One topic, or a mix that leans toward the topics that are going worst. Harder ones once a topic is going well. */
function puzzles(k) {
  const take = (k, n) => { const t = topic(k), seen = new Set(S.tries.map(x => x.i)), L = PROB.filter(q => q.k === k), fresh = L.filter(q => !seen.has(q.id)), pool = fresh.length >= n ? fresh : [...fresh, ...L.filter(q => seen.has(q.id)).sort(() => Math.random() - .5)]; const skip = t.rate > .8 && fresh.length > n ? Math.floor((fresh.length - n) / 2) : 0; return pool.slice(skip, skip + n).map(q => q.id); };
  let ids; if (k) ids = take(k, 10); else {
    const known = IDEAS.filter(i => S.ideas[i.k] || topic(i.k).n), L = (known.length > 2 ? known : IDEAS.slice(0, 3)).map(i => { const t = topic(i.k); return [i.k, t.rate === null ? .5 : t.rate - Math.min(t.n, 8) * .001]; }).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const share = [3, 2, 2, 1, 1, 1], want = {}; for (let i = 0, left = 10; left > 0; i++) { const j = i % L.length, n = Math.min(left, share[i % share.length]); want[L[j]] = (want[L[j]] || 0) + n; left -= n; }
    ids = Object.entries(want).flatMap(([k, n]) => take(k, n)).sort(() => Math.random() - .5);
  }
  begin({ kind: 'extra', i: 0, set: [0, 0], pack: k, q: ids.map(id => ({ t: 'puz', id, ph: 1 })) });
}
function weakest() { const sc = IDEAS.map(i => { const r = S.tries.filter(t => t.i.startsWith(i.k)).slice(-12); return [i.k, r.length ? r.filter(t => t.ok).length / r.length : 0]; }).sort((a, b) => a[1] - b[1]); return [...unseen(sc[0][0], 3), ...unseen(sc[1][0], 2)]; }
/* The day's game grows with the lessons: Atari Go, then Capture Five, then full 9×9 with the coach. */
const sessionGame = () => { const s = nextIdea()?.s || (nextIdea() ? 1 : 3); return ['game', 'five', 'full'][s - 1]; };
function today() {
  const n = nextIdea(), q = due().slice(0, 5).map(id => ({ t: 'puz', id, ph: 0 }));
  q.push(...(n ? learn(n) : weakest().map(id => ({ t: 'puz', id, ph: 1 }))), { t: sessionGame(), ph: 2 });
  begin({ kind: 'day', i: 0, q });
}
/* Opening a lesson or game adds a step to the browser's history. Back then closes it instead of leaving the site, and a reload opens it again. */
let opens = 0;
const opened = () => { try { return !!history.state?.work; } catch { return false; } };
const mark = on => { try { on ? history.pushState({ work: 1 }, '') : history.replaceState(null, ''); } catch {} };
function quit() { if (!opened()) return leave(); const n = opens; history.back(); setTimeout(() => { if (n === opens && !$('work').hidden) leave(); }, 600); }
function begin(r) { opens++; if (!opened()) mark(true); run = r; keepRun(); $('home').hidden = true; $('work').hidden = false; document.body.classList.add('working'); scrollTo(0, 0); next(); }
function next() {
  const s = run.q[run.i], full = run.kind === 'day';
  $('phase').hidden = !full; if (full) $('phase').innerHTML = PH.map((p, i) => { const none = !run.q.some(x => x.ph === i) && (!s || i < s.ph); return `<span class="${none ? 'none' : !s || i <= s.ph ? 'on' : ''}"${none ? ` title="Nothing to ${p.toLowerCase()} this time"` : ''}>${p}</span>`; }).join('');
  if (!s) return done();
  const go = () => { run.i++; keepRun(); next(); }, i = s.k && idea(s.k);
  if (s.t === 'demo') {
    const st = i.steps?.[s.s], q = st ? i.choice ? { k: i.k, b: [...st.b].join(''), t: at(st.t), a: st.a, say: st.say } : { k: i.k, b: [...st.b].join(''), t: at(st.t), u: st.u && at(st.u), ok: i.k === 'lib' ? G.group(st.b, at(st.t)).l : st.ok.map(at), say: st.say, demo: 1 } : { ...byId[s.id], say: i.intro };
    puzzle(q, i.name, go);
  } else if (s.t === 'puz') { const q = byId[s.id] || S.cards[s.id]?.q; if (!q) return go(); (q.mv ? recap : puzzle)(q, q.mv ? 'Key moment from your game' : s.ph === 0 ? 'Review' : idea(q.k)?.name || 'Key moment', ok => { grade(s.id, ok); if (run.set) run.set[ok ? 0 : 1]++; go(); }); }
  else if (s.t === 'learnt') { S.ideas[s.k] = S.ideas[s.k] || stamp(); save(); go(); }
  else if (s.t === 'game' || s.t === 'full' || s.t === 'five') (s.t === 'full' ? fullGame : atari)((kept, win) => { run.win = win; run.kept = kept.length; kept.forEach((id, i) => run.q.push({ t: 'keep', id, ph: 3, n: kept.length > 1 ? ` ${i + 1} of ${kept.length}` : '' })); go(); }, s.t === 'five' ? 5 : 1);
  else if (s.t === 'keep') { const q = S.cards[s.id]?.q; if (!q) return go(); recap(q, 'Key moment' + (s.n || ''), go, run.i < run.q.length - 1 && (() => { run.i = run.q.length; keepRun(); next(); })); }
}
function done() {
  tap = null; tok++; const full = run.kind === 'day', kept = run.kept, taught = [...run.q].reverse().find(s => s.t === 'learnt'), game = run.q.find(s => ['game', 'full', 'five'].includes(s.t)), played = !!game, again = game?.t, set = run.set;
  if (full && !S.days.includes(day())) { S.days.push(day()); save(); }
  show(new Uint8Array(A)); tag(); $('title').textContent = full ? 'Done for today' : 'Done';
  const bits = [], again0 = run.pack; if (taught) bits.push(`You finished the “${idea(taught.k).name}” lesson.`); if (played) bits.push(run.win ? 'You won your game.' : 'You lost your game.'); if (kept) bits.push(`You'll see the key moment${kept > 1 ? 's' : ''} again in tomorrow's review.`); if (set) bits.push(`You got ${set[0]} of ${set[0] + set[1]} right on the first try.${set[1] ? " You'll see the ones you missed again tomorrow." : ''}`); if (!bits.length) bits.push("That's all of them.");
  say(bits.join(' '), 'glad'); acts(['Home', quit, 1], ...(again ? [['Play another game', () => begin({ kind: 'extra', i: 0, q: [{ t: again, ph: 2 }] })]] : set ? [['More puzzles', () => puzzles(again0)]] : [])); 
  run = null; keepRun();
}
function leave() { tok++; tap = null; film(); $('work').hidden = true; $('home').hidden = false; document.body.classList.remove('working'); view(); home(); scrollTo(0, 0); }

/* ---- Home ---- */
function syncText() {
  $('sync').textContent = { cloud: "Your progress is saved to your Claude account, so you'll see it anywhere you're signed in.", code: 'Your progress syncs to every device that uses your code.', local: 'Your progress is only saved in this browser.', stuck: "Your progress is saved in this browser, but syncing isn't working right now. It'll try again after your next move.", none: "This browser isn't letting Goxira save. Copy a backup before you close the page." }[sync];
}
/* The diagram beside today's idea, drawn to the design system's board standard. */
const FIG = { ter: 'Whose point is this?', ded: 'Alive or dead?', cnt: "Who's ahead?", ctl: 'Who controls this point?', end: 'Is this game over?', lib: 'This stone has four liberties.', cap: 'The white stone is in atari.', esc: 'The black stone is in atari.', dbl: 'Find the double atari.', lad: 'Capture the ringed stone in a ladder.', net: 'Trap the ringed stone in a net.', con: 'Connect the ringed stones.', cut: 'Cut the ringed stones apart.', eye: 'Black needs two eyes.', fal: 'One of these eyes is false.', kil: 'Stop White from making two eyes.' };
function figure(i) {
  const st = i.steps?.[0], q = st ? null : PROB.find(p => p.k === i.k); if (!st && !q) return;
  const b = st ? st.b : Uint8Array.from(q.b, Number), t = st ? at(st.t) : q.t, u = st ? st.u && at(st.u) : q.u;
  $('figure').innerHTML = goban(b, { ring: i.k === 'lib' ? [] : rings(b, i.k, t, u), mark: i.k === 'lib' ? G.group(b, t).l : i.k === 'ter' || i.k === 'ctl' ? [t] : [] });
  $('figcap').textContent = FIG[i.k];
}
function goban(b, { ring = [], mark = [] } = {}) {
  const X = p => 34 + (p % 9) * 36, Y = p => 34 + ((p / 9) | 0) * 36; let h = '<rect x="14" y="14" width="328" height="328" fill="var(--goban-wood)" stroke="var(--goban-wood-edge)"/>';
  for (let i = 0; i < 9; i++) { const c = 34 + i * 36; h += `<path d="M34 ${c}H322M${c} 34V322" stroke="var(--goban-grid)" stroke-width=".9" stroke-linecap="square"/><text x="${c}" y="354" text-anchor="middle">${'ABCDEFGHJ'[i]}</text><text x="6" y="${c + 3}" text-anchor="middle">${9 - i}</text>`; }
  for (const p of [20, 24, 40, 56, 60]) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="2.6" fill="var(--goban-grid)"/>`;
  b.forEach((c, p) => { if (c) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="15.5" fill="var(--stone-${c === B ? 'black' : 'white'})" stroke="var(--stone-${c === B ? 'black' : 'white'}-rim)"/>`; });
  for (const p of ring) h += `<circle cx="${X(p)}" cy="${Y(p)}" r="8.5" fill="none" stroke="${inv(b[p])}" stroke-width="2.4"/>`;
  for (const p of mark) h += `<rect x="${X(p) - 5}" y="${Y(p) - 5}" width="10" height="10" fill="var(--fig-mark)"/>`;
  return `<svg viewBox="0 12 344 346" role="img" aria-label="Go diagram on a 9 by 9 board">${h}</svg>`;
}
function stats() {
  const f = fullGames(), a = atariGames(), c = fiveGames(), w = l => l.filter(g => g.win).length, ok = S.tries.filter(t => t.ok).length;
  $('stats').replaceChildren(...[['Days practiced', S.days.length ? plural(S.days.length, 'day') : 'None yet'], ['Lessons finished', `${Object.keys(S.ideas).length} of ${IDEAS.length}`], ['Solved on the first try', S.tries.length ? `${ok} of ${S.tries.length}` : 'None yet'], ['Atari Go', a.length ? `Level ${level()}, ${w(a)} of ${a.length} won` : 'Not played yet'], ['Capture Five', c.length ? `Level ${fiveLevel()}, ${w(c)} of ${c.length} won` : 'Not played yet'], ['Full 9×9 games', f.length ? `Level ${fullLevel()}, ${w(f)} of ${f.length} won` : 'Not played yet']].flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; d.className = 'gx-num'; return [t, d]; }));
}
/* Study, Puzzles, Board and Profile are views of one page, named in the address after the #. */
const VIEWS = ['study', 'puzzles', 'board', 'profile'];
function view() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'study';
  for (const x of VIEWS) $('view-' + x).hidden = x !== v;
  for (const l of document.querySelectorAll('[data-view]')) l.dataset.view === v ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  $('notice').hidden = true; confirmTwice = false;
}
function home() {
  const n = nextIdea(), d = due().length, l = level(), w = wins(), did = S.days.includes(day());
  $('today').textContent = run ? 'Continue' : did ? 'Start another session' : "Start today's session";
  $('headline').textContent = run ? 'Pick up where you left off' : n ? n.name : 'Mixed practice';
  $('notice').hidden = true; confirmTwice = false; figure(n || IDEAS[0]);
  $('hello').textContent = run ? "You stopped partway through. It's all still here." : (d ? `You have ${plural(d, 'position')} to review first. ` : '') + `${n ? 'A short lesson with a few problems' : 'A few problems on the things you find hardest'}, then ${{ game: 'a quick game of Atari Go. It takes about ten minutes.', five: 'a game of Capture Five. It takes about fifteen minutes.', full: 'a full 9×9 game with the coach. It takes about twenty-five minutes.' }[sessionGame()]}`;
  $('stages').innerHTML = STAGES.map((title, s) => { const L = IDEAS.filter(i => (i.s || 1) === s + 1), num = L.filter(i => S.ideas[i.k]).length;
    return `<section><div class="gx-stage-header"><h2 class="gx-h2">Stage ${s + 1}: ${title}</h2><span class="gx-kicker gx-num">${num} / ${L.length} finished</span></div><div class="gx-stage-grid">${L.map((i, x) => { const st = S.ideas[i.k] ? 'done' : i === n ? 'active' : 'open'; return `<button type="button" class="gx-lesson-cell" data-k="${i.k}"><span class="cell-top"><span class="gx-kicker gx-num">0${x + 1}</span><span class="gx-stone-dot gx-stone-dot--${st}" role="img" aria-label="${{ done: 'Finished', active: 'Next', open: 'Not started' }[st]}"></span></span><span><span class="gx-lesson-title">${i.name}</span><span class="gx-lesson-desc">${i.short}.</span></span></button>`; }).join('')}</div></section>`; }).join('');
  const row = i => { const t = topic(i.k), weak = t.n > 3 && t.rate < .6; return `<button type="button" class="topic" data-k="${i.k}"><span class="gx-lesson-title">${i.name}</span><span class="topic-note">${weak ? 'Needs work' : ''}</span><span class="gx-num topic-num">${t.solved} / ${t.all}</span></button>`; };
  $('topics').innerHTML = STAGES.map((title, s) => { const L = IDEAS.filter(i => (i.s || 1) === s + 1), sum = f => L.reduce((n, i) => n + topic(i.k)[f], 0); return `<section><div class="gx-stage-header"><h2 class="gx-h2">${title}</h2><span class="gx-kicker gx-num">${sum('solved')} / ${sum('all')} solved</span></div><div class="topics">${L.map(row).join('')}</div></section>`; }).join('');
  const five = fiveLevel(), fv = fiveGames(); $('cvsay').textContent = `Level ${five} of 9. ${G.LEVELS[five].say}.`; $('cv').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < five ? 'on' : ''}"></i>`).join('');
  $('lvsay').textContent = `Level ${l} of 9. ${G.LEVELS[l].say}.`; $('lv').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
  $('lvnote').textContent = 'The first player to capture anything wins. A game takes a few minutes.';
  const dots = (l, w) => l.slice(-10).map(g => `<i class="gx-stone-dot gx-stone-dot--${g.win ? 'done' : 'open'}" title="${g.win ? 'Won' : 'Lost'} at level ${+g.lv}"></i>`).join('') + (l.length ? `<span>${plural(w, 'win')} in ${plural(l.length, 'game')}</span>` : '');
  $('dots').innerHTML = dots(atariGames(), w); $('cdots').innerHTML = dots(fv, fv.filter(g => g.win).length); const fl = fullLevel(), fg = fullGames(); $('fdots').innerHTML = dots(fg, fg.filter(g => g.win).length);
  $('flv').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < fl ? 'on' : ''}"></i>`).join(''); $('flvsay').textContent = `Level ${fl} of 9. ${F.LEVELS[fl].say}.`; $('playfull').textContent = run?.g?.f ? 'Continue your full game' : 'Play a full game';
  const all = Object.values(S.cards).filter(c => c.step < 4).length;
  $('pile').textContent = !all ? "There's nothing to review yet. Problems you get wrong will come back here a day later, then after 3, 7 and 21 days. So will the key moments from your games." : `${d ? `${plural(d, 'position')} due today` : 'Nothing due today'}, ${all} in total.`;
  $('revnow').hidden = !d; stats(); syncText();
}
const replaceRun = f => { if (!run || confirmTwice) { confirmTwice = false; f(); } else { confirmTwice = true; $('notice').textContent = "You're in the middle of something else. Tap again to drop it and start this."; $('notice').hidden = false; scrollTo(0, 0); } }; let confirmTwice = false;

async function start() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (valid(o)) S = merge(fresh(), o); } catch {}
  try { run = JSON.parse(localStorage.getItem(KEY + '-run')); if (!run?.q) run = null; } catch {}
  view(); home(); $('today').disabled = true;
  addEventListener('popstate', () => { const open = !$('work').hidden; if (!opened()) { if (open) leave(); } else if (!open) run && PROB.length ? begin(run) : mark(false); });
  addEventListener('hashchange', () => { view(); if (opened()) return; if (!$('work').hidden) leave(); scrollTo(0, 0); });
  for (const l of document.querySelectorAll('[data-view]')) l.addEventListener('click', () => { if (!$('work').hidden) { leave(); mark(false); } });
  $('skip').onclick = e => { e.preventDefault(); ($('work').hidden ? $('home') : $('board')).focus(); };
  if (opened() && run) $('home').hidden = true;
  try { PROB = await (await fetch('problems.json')).json(); } catch { $('home').hidden = $('notice').hidden = false; $('notice').textContent = "The problems didn't load. Check your connection and reload the page."; return; }
  byId = Object.fromEntries(PROB.map(q => [q.id, q])); $('today').disabled = false; home();
  $('today').onclick = () => run ? begin(run) : today();
  $('mixed').onclick = () => replaceRun(() => puzzles());
  $('topics').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) replaceRun(() => puzzles(k)); };
  $('playfive').onclick = () => replaceRun(() => begin({ kind: 'extra', i: 0, q: [{ t: 'five', ph: 2 }] }));
  $('justplay').onclick = () => replaceRun(() => begin({ kind: 'extra', i: 0, q: [{ t: 'game', ph: 2 }] }));
  $('playfull').onclick = () => run?.g?.f ? begin(run) : replaceRun(() => begin({ kind: 'extra', i: 0, q: [{ t: 'full', ph: 2 }] }));
  $('revnow').onclick = () => replaceRun(() => begin({ kind: 'extra', i: 0, q: due().slice(0, 10).map(id => ({ t: 'puz', id, ph: 0 })) }));
  $('stages').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) replaceRun(() => begin({ kind: 'extra', i: 0, q: S.ideas[k] ? unseen(k, 5).map(id => ({ t: 'puz', id, ph: 1 })) : learn(idea(k)) })); };
  $('quit').onclick = quit;
  const B0 = $('board'), pt = e => { const r = B0.getBoundingClientRect(), f = v => Math.round((v * 100 - 8) / 10.5), x = f((e.clientX - r.left) / r.width), y = f((e.clientY - r.top) / r.height * 1.02); return x >= 0 && y >= 0 && x < 9 && y < 9 ? y * 9 + x : -1; };
  let down = false; const g = p => { if (p !== ghost) { ghost = p; draw(); } };
  B0.onpointerdown = e => { if (!tap) return; down = true; showCur = false; try { B0.setPointerCapture(e.pointerId); } catch {} g(pt(e)); };
  B0.onpointermove = e => { if (tap && (down || e.pointerType === 'mouse')) g(pt(e)); };
  B0.onpointerup = e => { const p = down ? pt(e) : -1; down = false; g(-1); if (p >= 0) tap?.(p); };
  B0.onpointercancel = B0.onpointerleave = () => { if (!down) g(-1); };
  B0.onblur = () => { showCur = false; draw(); }; B0.onfocus = () => { if (!down && B0.matches(':focus-visible')) { showCur = true; draw(); } };
  $('fback').onclick = () => reel?.step(-1); $('fon').onclick = () => reel?.step(1); $('fplay').onclick = () => reel?.toggle();
  document.addEventListener('keydown', e => { if (!reel || $('film').hidden || e.ctrlKey || e.metaKey || e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); reel.step(e.key === 'ArrowLeft' ? -1 : 1); });
  B0.onkeydown = e => { if (reel && !$('film').hidden) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { const c = v => Math.max(0, Math.min(8, v)); cur = c(((cur / 9) | 0) + m[1]) * 9 + c(cur % 9 + m[0]); showCur = true; draw(); aside(`${name(cur)}: ${['empty', 'black stone', 'white stone'][V.b[cur]]}`); e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showCur = true; tap?.(cur); } };
  $('bcopy').onclick = async () => { const t = JSON.stringify(S); $('code').value = t; try { await navigator.clipboard.writeText(t); $('bmsg').textContent = "Copied. Paste it somewhere safe."; } catch { $('code').select(); $('bmsg').textContent = "Couldn't copy it automatically. Your backup is in the box above."; } };
  $('brest').onclick = () => { let o = null; try { o = JSON.parse($('code').value); } catch {} if (!valid(o)) return $('bmsg').textContent = "That isn't a Goxira backup."; S = merge(S, o); save(); home(); $('bmsg').textContent = 'Restored.'; };
  const wipeTwice = twice(); $('wipe').onclick = () => { if (!wipeTwice(() => { $('bmsg').textContent = "This deletes all your progress, including on synced devices. Tap again to go ahead."; })) return; S = { ...fresh(), since: Date.now() }; run = null; keepRun(); save(); home(); $('bmsg').textContent = "All your progress has been deleted."; };
  if (opened()) run ? begin(run) : mark(false);
  window.claude?.hot?.snapshot?.(() => ({ open: !$('work').hidden }));
  const reopen = d => { if (d?.open && run && $('work').hidden) begin(run); }; window.claude?.hot?.ready ? window.claude.hot.ready(reopen) : reopen(window.claude?.hot?.data);
  connect();
}
start();
}
