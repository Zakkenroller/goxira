/* A stand-in for Netlify Blobs with the same conditional writes. */
export const memory = () => { const m = new Map(); let n = 0; return { m,
  async getWithMetadata(k) { const v = m.get(k); return v ? { data: JSON.parse(v.t), etag: v.etag, metadata: {} } : null; },
  async setJSON(k, d, o = {}) { const v = m.get(k); if ((o.onlyIfNew && v) || (o.onlyIfMatch && v?.etag !== o.onlyIfMatch)) return { modified: false }; const etag = `"${++n}"`; m.set(k, { t: JSON.stringify(d), etag }); return { modified: true, etag }; } }; };
