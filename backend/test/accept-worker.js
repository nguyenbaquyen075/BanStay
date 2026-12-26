import { parentPort, workerData } from 'node:worker_threads';
import { openDatabase } from '../src/db.js';
import './clock.js';
import { start } from './http.js';

const { path, token, id, stay, gate } = workerData;
const db = openDatabase(path);
const app = await start(db);
const lock = new Int32Array(gate);
parentPort.postMessage('ready');
Atomics.wait(lock, 0, 0, 10000);
try {
  const response = await app.fetch(stay ? '/api/bookings' : '/api/bookings/' + id + '/status', {
    method: stay ? 'POST' : 'PATCH',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(stay ?? { status: 'accepted' }),
  });
  parentPort.postMessage({ code: response.status, body: await response.json() });
} finally {
  app.close();
  db.close();
}
