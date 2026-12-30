import test from 'node:test';
import assert from 'node:assert/strict';
await import('../site/go.js'); await import('../site/full.js');
const F = globalThis.Full, board = r => Uint8Array.from(r.join(''), c => '.XO'.indexOf(c));
const walls = Array(9).fill('...XO....');

test('a finished board counts stones and surrounded points', () => {
  const b = board(walls), own = Array.from(b, (_, p) => p % 9 < 4 ? 1 : -1), s = F.score(b, own, .5);
  assert.deepEqual([s.black, s.white, s.dead.length], [36, 45, 0]);
});
test('captured stones left on the board count for the other side', () => {
  const r = walls.slice(); r[4] = '...XO.X..'; const b = board(r), own = Array.from(b, (_, p) => p % 9 < 4 ? 1 : -1), s = F.score(b, own, .5);
  assert.deepEqual([s.black, s.white, s.dead], [36, 45, [42]]);
});
test('one undecided stone does not cancel the captured stones around it', () => {
  const r = walls.slice(); r[4] = '...XO.X..'; r[8] = '...XO...X'; const b = board(r), own = Array.from(b, (_, p) => p % 9 < 4 ? 1 : -1); own[80] = 0;
  const s = F.score(b, own, .5);
  assert.equal(s.who[42], 2); assert.deepEqual([s.black, s.white], [37, 44]);
});
test('empty points between two living groups belong to nobody', () => {
  const b = board(Array(9).fill('...X.O...')), own = Array.from(b, (_, p) => p % 9 < 4 ? 1 : p % 9 > 4 ? -1 : .6), s = F.score(b, own, .5);
  assert.deepEqual([s.black, s.white], [36, 36]);
});
