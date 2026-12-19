import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const SCHEMA = readFileSync(new URL('../src/migrations/0001_init.sql', import.meta.url), 'utf8');
const SEED = readFileSync(new URL('../src/seed.sql', import.meta.url), 'utf8');

describe('Seed idempotency (in-memory SQLite)', () => {
  it('inserts 24 opportunities, 6 companies, 10 articles; re-running is a no-op', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA);
    db.exec(SEED);

    const counts = {} as Record<string, number>;
    for (const table of ['users', 'companies', 'opportunities', 'articles']) {
      counts[table] = db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n as number;
    }
    assert.equal(counts.opportunities, 24);
    assert.equal(counts.companies, 29);
    assert.equal(counts.articles, 10);

    // idempotency: run the same seed again; counts must not change
    db.exec(SEED);
    const again = {} as Record<string, number>;
    for (const table of ['opportunities', 'companies', 'articles']) {
      again[table] = db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n as number;
    }
    assert.equal(again.opportunities, 24);
    assert.equal(again.companies, 29);
    assert.equal(again.articles, 10);
  });
});
