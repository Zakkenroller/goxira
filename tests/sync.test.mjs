import test from 'node:test'; import assert from 'node:assert/strict';
import { handle } from '../functions/sync.mjs'; import { memory } from './store.mjs';
const C = 'ABCDEFGHJKMNPQRSTVWX', P = n => ({ since: 0, games: [{ at: n }], tries: [], cards: {}, ideas: {}, days: [] });
const ask = (s, method, body, code = C) => handle(new Request('https://x/api/sync', { method, headers: { 'x-goxira-code': code }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }), s);
test('saves, reads back and refuses a stale write', async () => {
  const s = memory(); assert.equal((await ask(s, 'GET')).status, 404);
  const a = await (await ask(s, 'PUT', { progress: P(1), etag: null })).json(); assert.ok(a.etag);
  assert.equal((await (await ask(s, 'GET')).json()).progress.games[0].at, 1);
  assert.equal((await ask(s, 'PUT', { progress: P(2), etag: a.etag })).status, 200);
  const late = await ask(s, 'PUT', { progress: P(3), etag: a.etag }); assert.equal(late.status, 409); assert.equal((await late.json()).progress.games[0].at, 2);
  assert.equal((await ask(s, 'PUT', { progress: P(4), etag: null })).status, 409);
});
test('rejects bad codes, bad data and oversized data', async () => {
  const s = memory(); for (const c of ['', 'short', C.toLowerCase(), C + 'A', 'I'.repeat(20)]) assert.equal((await ask(s, 'GET', null, c)).status, 400);
  for (const b of ['{', '{}', { progress: { games: 1 } }]) assert.equal((await ask(s, 'PUT', b)).status, 400);
  assert.equal((await ask(s, 'PUT', 'x'.repeat(1_000_001))).status, 413); assert.equal((await ask(s, 'POST', 'x')).status, 405); assert.equal(s.m.size, 0);
});
test('codes are separate and never stored as typed', async () => {
  const s = memory(); await ask(s, 'PUT', { progress: P(1) }); assert.equal((await ask(s, 'GET', null, 'Z'.repeat(20))).status, 404); assert.ok(![...s.m.keys()].some(k => k.includes(C)));
});
test('a cancelled code stays cancelled and its progress is gone', async () => {
  const s = memory(); assert.equal((await ask(s, 'DELETE')).status, 404); assert.equal(s.m.size, 0);
  const a = await (await ask(s, 'PUT', { progress: P(1), etag: null })).json();
  assert.equal((await ask(s, 'DELETE')).status, 200); assert.equal((await ask(s, 'GET')).status, 410);
  for (const etag of [a.etag, null, '"99"']) assert.equal((await ask(s, 'PUT', { progress: P(2), etag })).status, 410);
  assert.equal((await ask(s, 'DELETE')).status, 200); assert.ok(![...s.m.values()].some(v => v.t.includes('games')));
});
