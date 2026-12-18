import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { start } from '../test/http.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'banstay-bench-'));
const db = openDatabase(join(dir, 'bench.sqlite'));
let app;
try {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  const query =
    '/api/homestays?area=dong-van&minPrice=100000&maxPrice=700000&guests=2&rooms=1&checkIn=2027-01-01&checkOut=2027-01-03';
  const times = [];
  for (let i = -10; i < 100; i++) {
    const begin = performance.now();
    const response = await app.fetch(query);
    const result = await response.json();
    const elapsed = performance.now() - begin;
    assert.equal(response.status, 200);
    assert.equal(result.pagination.total, 2);
    if (i >= 0) times.push(elapsed);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(process.version, app.mode, query);
  console.table({
    samples: times.length,
    mean: avg,
    p50: (times[49] + times[50]) / 2,
    p95: times[94],
    max: times.at(-1),
  });
} finally {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
}
