// Run with Node 22.17+ from the studio: node --experimental-strip-types scripts/check-bust.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUST_DEFAULTS, BustPhysics, applyBustMotion, bustWeights } from '../src/engine/bustPhysics.ts';
import { createDefaultParams } from '../src/types/live2d.ts';

const on = { ...BUST_DEFAULTS, enabled: true, breathEnabled: false };
const output = p => [p.ParamBustRX, p.ParamBustRY, p.ParamBustLX, p.ParamBustLY];
const zero = [0, 0, 0, 0];

function sweep(fps, config = on) {
  const physics = new BustPhysics();
  const p = createDefaultParams();
  const samples = [];
  for (let i = 0; i <= fps * 4; i++) {
    const phase = Math.min(i / fps, 2) * Math.PI;
    p.ParamBodyAngleX = 9 * Math.sin(phase);
    p.ParamBodyAngleY = 5 * Math.cos(phase);
    p.ParamBodyAngleZ = 5 * Math.sin(phase);
    physics.update(1 / fps, p, config);
    assert.ok(output(p).every(x => Number.isFinite(x) && Math.abs(x) <= 1.5));
    if (i % (fps / 30) === 0) samples.push(output(p));
  }
  assert.deepEqual(samples[0], zero);
  assert.ok(samples.some(a => Math.abs(a[0]) > 0.4 && Math.abs(a[1] - a[3]) > 0.05));
  assert.ok(samples.at(-1).every(v => Math.abs(v) < 0.001));
  return samples.flat();
}
const reference = sweep(120);
for (const fps of [30, 60]) {
  const diff = Math.max(...sweep(fps).map((v, i) => Math.abs(v - reference[i])));
  console.log(fps, 'fps vs 120 fps, maximum absolute error', diff);
  assert.ok(diff < 0.02);
}
sweep(30, { ...on, bustStrength: 1.5, bustDamping: 1, bustFrequency: 3 });

const physics = new BustPhysics();
const state = createDefaultParams();
for (const stop of [{ enabled: false }, { bustEnabled: false }, { bustStrength: 0 }, 'reset', 'pause']) {
  physics.update(1 / 60, state, on);
  state.ParamBodyAngleX = -state.ParamBodyAngleX || 9;
  physics.update(1 / 60, state, on);
  assert.notEqual(state.ParamBustRX, 0);
  if (stop === 'reset') physics.reset();
  else {
    physics.update(stop === 'pause' ? 1 : 1 / 60, state, { ...on, ...stop });
    assert.deepEqual(output(state), zero);
  }
  state.ParamBodyAngleX *= -1;
  physics.update(1 / 60, state, on);
  assert.deepEqual(output(state), zero);
}
state.ParamBreath = 1;
physics.update(1 / 60, state, { ...on, breathEnabled: true });
assert.ok(state.ParamBustRY < 0 && state.ParamBustLY < 0);

for (const [folder, expected, file = 'rig'] of [
  ['reiun', ['body_inner', 'bow']],
  ['zuiko', ['body_inner', 'strap_L', 'strap_R']],
  ['model', ['body_inner', 'jacket_torso']],
  ['rollei', ['Vestment', 'Mantle'], 'front'],
  ['rollei', ['Vestment', 'Mantle_Front'], 'left'],
]) {
  const rig = JSON.parse(readFileSync(new URL('../public/' + folder + '/' + file + '.json', import.meta.url)));
  const active = [];
  for (const { id, bounds: b, meshRows: rows, meshCols: cols } of rig.parts) {
    const base = new Float32Array((rows + 1) * (cols + 1) * 2);
    for (let r = 0, i = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        base[i++] = b.x + c * b.w / cols;
        base[i++] = b.y + r * b.h / rows;
      }
    }
    const weights = bustWeights(rig, id, base);
    if (!weights) continue;
    active.push(id);
    assert.ok(weights.some(v => v > 0));
    const stride = 2 * (cols + 1);
    if (id === 'body_inner') {
      assert.ok(weights.slice(0, stride).every(v => v === 0));
      assert.ok(weights.slice(-stride).every(v => v === 0));
    }
    // Check both triangles of every cell at all extreme spring combinations.
    for (let mask = 0; mask < 16; mask++) {
      const verts = base.slice();
      const axis = bit => mask & bit ? 1.5 : -1.5;
      applyBustMotion(verts, weights, {
        ParamBustRX: axis(1), ParamBustRY: axis(2), ParamBustLX: axis(4), ParamBustLY: axis(8),
      });
      const area = (a, b, c) => (verts[b] - verts[a]) * (verts[c+1] - verts[a+1])
        - (verts[c] - verts[a]) * (verts[b+1] - verts[a+1]);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * stride + c * 2;
          assert.ok(area(i, i + 2, i + stride) > 0);
          assert.ok(area(i + 2, i + stride + 2, i + stride) > 0);
        }
      }
    }
  }
  assert.deepEqual(active.sort(), expected.sort());
  console.log(folder, active, 'mesh OK');
}
