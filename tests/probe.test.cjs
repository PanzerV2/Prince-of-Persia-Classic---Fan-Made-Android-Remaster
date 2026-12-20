'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// Load the actual platform hook with synthetic register and map data.
const R = new Int32Array(16);
const F = new Float32Array(R.buffer);
const buffer = new ArrayBuffer(9 * 1024 * 1024);
const f32 = new Float32Array(buffer);
const map = 4096;
const context = {
  buffer, R, F, f32, D: new Float64Array(R.buffer),
  m: new Int32Array(buffer), i16: new Int16Array(buffer), u8: new Uint8Array(buffer),
  TextEncoder, TextDecoder, bank: {}, externals: {},
  symbols: {1: 'Renderer_nativeRender'},
  invoke(address) {
    assert.equal(address, 0x4ab0f5);
    return map;
  }
};
const platform = path.join(__dirname, '../runtime/platform.js');
vm.runInNewContext(fs.readFileSync(platform, 'utf8'), context, {filename: platform});

function scan(start, limit, increment = 1, tileSize = 96) {
  R[13] = 128;
  f32[R[13] >> 2] = limit;
  f32[(map + 296) >> 2] = 160;
  f32[(map + 304) >> 2] = tileSize;
  F[0] = start;
  F[1] = increment;
  const points = [];
  while (F[0] < f32[R[13] >> 2]) {
    const x = F[0];
    points.push(x);
    context.advanceCombatProbe();
    assert.equal(R[14], 0x4720b3);
    assert.ok(F[0] > x);
  }
  return points;
}

test('retains the first and last original point in every partial or full column', () => {
  for (const start of [0.125, 64.999, 95.75, 952, 1900.3, 4095.9998, 8080.13, 11020]) {
    const end = Math.fround(start + 544.25);
    const points = scan(start, end);
    const original = [];
    for (let p = Math.fround(start); p < end; p = Math.fround(p + 1)) original.push(p);
    const column = p => Math.trunc(Math.fround(p / 96));
    for (let i = 0; i < original.length; i++) {
      const col = column(original[i]);
      if (column(original[i - 1]) !== col || column(original[i + 1]) !== col) {
        assert.ok(points.includes(original[i]));
      }
    }
    assert.ok(points.every(x => original.includes(x)));
    assert.ok(points.length < original.length / 10);
  }
});

test('a 38.4 pixel blade or 96 pixel floor cannot fit between probes', () => {
  const points = scan(901.75, 1666.75);
  for (let i = 1; i < points.length; i++) {
    assert.ok(points[i] - points[i - 1] <= 32);
  }
  for (const width of [38.4, 96]) {
    for (let left = 902; left + width < 1666; left += 0.25) {
      assert.ok(points.some(p => p > left && p < left + width));
    }
  }
});

test('falls back to the original addition outside the known map layout', () => {
  assert.deepEqual(scan(14, 18, 1, 128), [14, 15, 16, 17]);
  assert.deepEqual(scan(14, 18, 0.5), [14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5]);
  assert.deepEqual(scan(15359, 15363), [15359, 15360, 15361, 15362]);
  assert.deepEqual(scan(-2, 1), [-2, -1, 0]);
});
