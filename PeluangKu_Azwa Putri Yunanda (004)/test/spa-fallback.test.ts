import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.ts';

describe('SPA fallback (redirect loop fix)', () => {
  // Mock D1 binding used by all routes
  const mockDb = {
    prepare: () => ({
      all: async () => ({ results: [{ cnt: 0 }] }),
    }),
  } as any;

  const env = { DB: mockDb } as any;

  it('GET / returns 200 with HTML (not 301/302/307/308)', async () => {
    const app = createApp(env);
    const res = await app.fetch(new Request('http://localhost/'), env);
    assert.equal(res.status, 200, `expected 200, got ${res.status}`);
    const body = await res.text();
    assert.match(body, /<!DOCTYPE html>/);
  });

  it('GET /index.html returns 200 with HTML (not 301/302/307/308)', async () => {
    const app = createApp(env);
    const res = await app.fetch(new Request('http://localhost/index.html'), env);
    assert.equal(res.status, 200, `expected 200, got ${res.status}`);
    const body = await res.text();
    assert.match(body, /<!DOCTYPE html>/);
  });

  it('GET /<deep-route> does not create a redirect loop', async () => {
    const app = createApp(env);
    const res = await app.fetch(new Request('http://localhost/cari/abc'), env);
    // Either 200 (inline HTML) or 301/302/307/308 redirecting to "/"
    // Must not redirect to "/cari/abc" itself
    if (res.status === 301 || res.status === 302 || res.status === 307 || res.status === 308) {
      const loc = res.headers.get('location');
      assert.ok(loc, 'redirect must have Location header');
      assert.notEqual(loc, '/cari/abc', 'redirect must not point to the same path');
      assert.equal(loc, '/', 'redirect must point to "/"');
    } else {
      assert.equal(res.status, 200, 'expected 200 with inline HTML');
    }
  });
});
