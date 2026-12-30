/* Keeps one person's progress so it can follow them to another browser.
   There are no accounts: whoever holds the sync code can read and replace the progress saved under it.
   The code arrives in a header (never the address) and only its hash is stored. */
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const CODE = /^[0-9A-HJKMNP-TV-Z]{20}$/, MAX = 1_000_000;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const isProgress = p => p && typeof p === 'object' && [p.games, p.tries, p.days].every(Array.isArray) && [p.cards, p.ideas].every(o => o && typeof o === 'object' && !Array.isArray(o));

export async function handle(req, store) {
  const code = req.headers.get('x-goxira-code') || '';
  if (!CODE.test(code)) return json({ error: 'bad code' }, 400);
  const key = createHash('sha256').update('goxira:' + code).digest('hex');
  const current = () => store.getWithMetadata(key, { type: 'json', consistency: 'strong' });
  if (req.method === 'GET') { const c = await current(); return c ? json({ progress: c.data, etag: c.etag }) : json({ error: 'nothing saved' }, 404); }
  if (req.method !== 'PUT') return json({ error: 'method' }, 405);
  const text = await req.text(); if (text.length > MAX) return json({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'not json' }, 400); }
  if (!isProgress(body?.progress)) return json({ error: 'not progress' }, 400);
  /* Write only over the copy this browser last saw. Otherwise send back the newer one to be merged. */
  const r = await store.setJSON(key, body.progress, body.etag ? { onlyIfMatch: body.etag } : { onlyIfNew: true });
  if (r.modified) return json({ etag: r.etag });
  const c = await current(); return c ? json({ progress: c.data, etag: c.etag }, 409) : json({ error: 'nothing saved' }, 404);
}
/* Previews get their own store, so testing never touches real progress. */
export default (req, context) => handle(req, getStore({ name: context.deploy?.context === 'production' ? 'progress' : 'progress-preview', consistency: 'strong' }));
export const config = { path: '/api/sync', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
