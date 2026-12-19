import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.ts';

describe('GET /api/health', () => {
  it('returns status ok and service name (unit, no server needed)', async () => {
    const env = {} as any;
    const app = createApp(env);
    const res = await app.fetch(new Request('http://localhost/api/health'), env);

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'peluangku');
  });
});
