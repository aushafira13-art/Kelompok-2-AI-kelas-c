import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.ts';

describe('GET /api/health/db', () => {
  it('returns row counts of companies, opportunities, and articles', async () => {
    // Mock D1 binding so the endpoint can be tested without a live DB.
    const mockDb = {
      prepare: () => ({
        all: async () => ({ results: [{ cnt: 0 }] }),
      }),
    };
    const env = { DB: mockDb } as any;
    const app = createApp(env);

    const res = await app.fetch(new Request('http://localhost/api/health/db'), env);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(typeof body.companies, 'number');
    assert.equal(typeof body.opportunities, 'number');
    assert.equal(typeof body.articles, 'number');
    assert.ok(Number.isInteger(body.companies));
    assert.ok(Number.isInteger(body.opportunities));
    assert.ok(Number.isInteger(body.articles));
  });
});
