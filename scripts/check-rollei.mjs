// Run against the checked-in Web UI assets, without the optional PSD source directory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sampleAction } from '../src/engine/expressions.ts';
import { rolleiPose } from '../src/engine/rollei.ts';
import { STUDIO_CHARACTERS, PORTRAIT_VIEWS, createDefaultParams, portraitFamily, VOWEL_PRESETS } from '../src/types/live2d.ts';

const bytes = src => readFileSync(new URL('../public/' + src, import.meta.url));
const defaults = createDefaultParams();
assert.equal(new Set(STUDIO_CHARACTERS.map(c => portraitFamily(c.id) ?? c.id)).size, 5);

function grid({ bounds: b, meshRows: rows, meshCols: cols }) {
  const xy = new Float32Array((rows + 1) * (cols + 1) * 2);
  for (let r = 0, i = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      xy[i++] = b.x + b.w * c / cols;
      xy[i++] = b.y + b.h * r / rows;
    }
  }
  return xy;
}

function checkTriangles({ id, meshRows: rows, meshCols: cols }, v) {
  const step = 2 * (cols + 1);
  const area = (a, b, c) => (v[b] - v[a]) * (v[c+1] - v[a+1]) - (v[b+1] - v[a+1]) * (v[c] - v[a]);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * step + c * 2;
      assert(area(i, i+2, i+step) > 0 && area(i+2, i+step+2, i+step) > 0, id + ' folded');
    }
  }
}

let catalog;
for (const id of PORTRAIT_VIEWS.rollei) {
  const rig = JSON.parse(bytes(STUDIO_CHARACTERS.find(c => c.id === id).rigUrl));
  assert.equal(rig.profile, id);
  assert.equal(portraitFamily(id), 'rollei');
  assert.equal(rig.parts.length, id === 'rollei' ? 78 : 80);
  assert.equal(rig.expressions.length, 60);
  catalog ??= rig.expressions;
  assert.deepEqual(rig.expressions, catalog);
  const hair = rig.parts.filter(p => p.hair);
  assert.equal(hair.length, 12);
  const layers = new Map();
  for (const part of rig.parts) {
    assert.equal(part.zIndex, layers.size);
    const png = bytes(part.src);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [part.bounds.w, part.bounds.h]);
    layers.set(part.id, grid(part));
  }
  assert.equal(layers.size, rig.parts.length);
  if (id === 'rollei45') {
    assert.deepEqual(rig.parts.filter(p => p.group === 'body').map(p => p.id),
      ['Mantle_Back', 'Sleeve_R', 'Vestment', 'Sleeve_L', 'Mantle_Front']);
  }

  function draw(p, frame) {
    const pose = rolleiPose(rig, p, .56, frame);
    const active = new Map();
    for (const part of rig.parts) {
      const src = layers.get(part.id), dst = new Float32Array(src.length);
      const { opacity } = pose(part, src, dst);
      assert(opacity >= 0 && opacity <= 1, part.id);
      if (!opacity) continue;
      checkTriangles(part, dst);
      active.set(part.id, dst);
    }
    assert.equal([...active.keys()].filter(k => k.startsWith('Mouth_')).length, 1);
    return active;
  }

  for (const [i, { id: code, pose }] of catalog.entries()) {
    const n = i + 1, p = { ...defaults };
    assert.equal(code, String(n).padStart(2, '0'));
    const anim = sampleAction({ number: n, start: 0, blink: pose.blink, sigh: false }, 560, p, false);
    assert.equal(anim.allowBlink, pose.blink);
    const active = draw(p, anim.frame);
    assert(active.has('Mouth_' + pose.mouth), code);
    for (const side of ['R', 'L']) {
      const eye = side === 'L' && pose.wink ? 'Joy' : pose.eye;
      assert(active.has('Eye_' + side + '_' + eye) || active.has('FX_' + side + '_' + eye), code);
    }
    if (pose.wink) {
      const later = sampleAction({ number:n, start:0 }, 1200, p, false);
      assert(draw(p, later.frame).has('Eye_L_Open'));
    }
  }

  const lips = new Set();
  for (const vowel of VOWEL_PRESETS) {
    const p = { ...defaults, ...vowel.params };
    const active = draw(p, sampleAction({ number:60, start:0 }, 560, p, true).frame);
    const [mouth, v] = [...active].find(([k]) => k.startsWith('Mouth_'));
    assert.notEqual(mouth, 'Mouth_Tongue');
    lips.add([mouth, v[0], v[1]].join());
  }
  assert.equal(lips.size, VOWEL_PRESETS.length);

  for (const d of [-1, 1]) {
    const p = { ...defaults, ParamAngleZ:d*30, ParamAngleX:d*30, ParamAngleY:d*30, ParamBodyAngleZ:d*10,
      ParamBodyAngleX:d*10, ParamBodyAngleY:d*10, ParamEyeBallX:d, ParamEyeBallY:-d,
      ParamBreezeX:d, ParamBreezeY:d*.6, ParamStrandFlow:1.5, ParamBangsFlow:1.5 };
    const wind = draw(p);
    const still = draw({ ...p, ParamStrandFlow:0, ParamBangsFlow:0 });
    for (const { id: key } of hair) {
      const a = wind.get(key), b = still.get(key);
      assert.deepEqual(a.slice(0,2), b.slice(0,2), key + ' root');
      assert.notDeepEqual(a.slice(-2), b.slice(-2), key + ' tip');
    }
    assert.deepEqual(wind.get('Vestment').slice(-2), layers.get('Vestment').slice(-2));
  }
  console.log(id, '60 expressions, speech, hair roots and tips, mesh orientation OK');
}
