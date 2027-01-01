import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, weave } from '../src/components/wind3d.js';

// Lỗi từng gặp: tranh bị kéo giãn khi gió thổi. Lưới phải giữ cỡ, gốc đứng yên, ngọn đi cả theo chiều sâu.
for (const [name, kind] of [['vải', 1], ['cây', 0], ['cành', .5]]) test(`Gió 3D – ${name} bay mà không giãn`, () => {
  const mesh = weave(new Uint8Array(20 * 6).fill(1), 20, 6, 320, 96, x => [x / 320, x / 320, kind]);
  const body = simulate(mesh, 80);
  let deep = 0, moved = 0;
  const off = [];
  for (let i = 0; i < 400; i++) {
    body.advance(i / 60);
    for (let k = 0; k < body.length.length; k++) {
      const a = mesh.links[k * 2] * 3, b = mesh.links[k * 2 + 1] * 3, p = body.now;
      const size = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) / body.length[k];
off.push(Math.abs(size - 1));
    }
    for (let j = 0; j < body.now.length; j += 3) {
      const x = mesh.rest[j / 3 * 2], y = mesh.rest[j / 3 * 2 + 1];
      if (x === 0) assert.deepEqual([...body.now.slice(j, j + 3)], [x, y, 0]);
      deep = Math.max(deep, Math.abs(body.now[j + 2])); moved = Math.max(moved, Math.hypot(body.now[j] - x, body.now[j + 1] - y));
    }
  }
  // Mối nối sát gốc được phép giãn thoáng qua khi gió giật; phần còn lại phải gần như nguyên cỡ.
  off.sort((a, b) => a - b);
  assert.ok(off[off.length * .95 | 0] < .08 && off.at(-1) < .3, `95% lệch ${off[off.length * .95 | 0].toFixed(3)}, lớn nhất ${off.at(-1).toFixed(2)}`);
  assert.ok(deep > 15 && moved > 5, `sâu ${deep.toFixed(0)}, ngang ${moved.toFixed(0)}`);
});

test('Gió 3D – khoảng trống giữa hai vật không bị nối', () => {
  const mesh = weave(Uint8Array.from([1, 0, 0, 1]), 4, 1, 64, 16, () => [1, 0, 0]);
  assert.equal(mesh.links.length / 2, 12);
});
