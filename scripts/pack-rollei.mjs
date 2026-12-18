// Rebuild from the editable source pack. Runtime builds consume only public/rollei.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] ?? path.join(root, '../Rollei/Live2D'));
const out = path.join(root, 'public/rollei');
const read = file => JSON.parse(fs.readFileSync(path.join(source, file), 'utf8'));
const { eyes, mouths, catalog } = read('expressions.json');
assert.equal(catalog.length, 60);
const expressions = catalog.map(({ id, zh, en, description, eye, mouth, ...pose }, i) => {
  assert.equal(Number(id), i + 1);
  return { id, name: en, nameZh: zh, pose: { ...pose, eye: eyes[eye] ?? eye, mouth: mouths[mouth] } };
});

const labels = {
  Flyaway: '飛髮', Wisp: '細髮', Ribbon: '外層長髮', Back: '後髮', Temple: '側髮', Fringe: '瀏海',
  Temple_under: '耳後補髮', Mantle: '披肩', Mantle_Back: '肩後披肩', Mantle_Front: '肩前披肩',
  Mitre: '主教帽', Sleeve: '衣袖與手', Vestment: '長袍與靴子', Face: '臉部底圖', Brow: '眉',
  pool: '淚光', stream: '淚痕', sweat: '汗滴', star: '星光', blush: '紅暈', caret: '尖角笑眼',
  spiral: '螺旋眼', squeeze: '擠眼', bar: '方塊眼',
};
const eyeNames = ['睜眼','星光眼','驚訝眼','失神眼','柔和眼','半閉眼','瞇眼','閉眼','怒眼','淚眼','斜睨','笑眼'];
const lipNames = ['平嘴','微笑','難過','波浪嘴','微張','說話','大笑','圓嘴','咬牙','露齒笑','擔憂','尖叫','貓嘴','吐舌','方嘴','噘嘴'];
function label(id) {
  if (labels[id]) return labels[id];
  const [group, side, form] = id.split('_');
  if (group === 'Mouth') return '嘴型 · ' + lipNames[mouths.indexOf(side)];
  const suffix = group === 'Eye' ? eyeNames[eyes.indexOf(form)] : labels[form ?? group];
  assert(suffix, id);
  return ({ R:'右', L:'左', C:'中央' })[side] + suffix;
}

for (const key of ['front', 'left']) {
  const { width, height, eyeBoxes, mouthXY, layers } = read(key + '/layers.json');
  const side = key === 'left';
  const norm = ([x, y]) => [x / width, y / height];
  fs.mkdirSync(path.join(out, key), { recursive:true });
  // The ten PSD optics are alternatives to the open-eye plates. The viewer
  // deforms the iris within each drawn eye, including during lid changes.
  const parts = layers.filter(l => l.group !== 'Optics').map((l, zIndex) => {
    const { id, x, y, w, h } = l;
    assert.equal(l.file, 'parts/' + id + '.png');
    const image = fs.readFileSync(path.join(source, key, l.file));
    assert.equal(image.readUInt32BE(16), w);
    assert.equal(image.readUInt32BE(20), h);
    fs.writeFileSync(path.join(out, key, id + '.png'), image);
    const group = l.drive ? 'hair' : l.group === 'Body' ? 'body'
      : id === 'Mitre' ? 'accessory' : ['Temple_under', 'Face'].includes(id) ? 'head' : 'face';
    const pivot = l.drive ? [0.5, (l.anchor - y) / h] : [0.5, 0.5];
    const eye = l.group === 'Eyes';
    const meshCols = eye ? 20 : Math.max(4, Math.ceil(w / 17));
    const meshRows = eye ? 12 : l.drive ? 36 : Math.max(4, Math.ceil(h / 18));
    return { id, name: id.replaceAll('_', ' '), nameZh: label(id), group, zIndex, pivot,
      bounds:{ x, y, w, h }, meshCols, meshRows, visible:true, opacity:1,
      src:'./rollei/' + key + '/' + id + '.png',
      hair: l.drive ? { kind:l.kind, amplitude:l.drive } : undefined };
  });
  const ids = parts.map(p => p.id);
  assert.equal(new Set(ids).size, parts.length);
  assert.equal(parts.filter(p => p.hair).length, 12);
  if (side) {
    const order = ['Mantle_Back', 'Sleeve_R', 'Vestment', 'Sleeve_L', 'Mantle_Front'];
    assert.deepEqual(parts.filter(p => p.group === 'body').map(p => p.id), order);
  }
  for (const { pose } of expressions) {
    for (const s of ['R', 'L']) assert(ids.includes('Eye_' + s + '_' + pose.eye) || ids.includes('FX_' + s + '_' + pose.eye));
    assert(ids.includes('Mouth_' + pose.mouth));
  }
  const rig = {
    profile: side ? 'rollei45' : 'rollei', modelName:'Rollei', version:'1.0.0',
    artwork:'gemini-nano-banana-3', canvasWidth:width, canvasHeight:height,
    headPivot:norm([side ? 839 : 875, 450]), neckPivot:norm([side ? 858 : 875, 557]),
    eyeRCenter:norm(eyeBoxes[0]), eyeLCenter:norm(eyeBoxes[1]), mouthCenter:norm(mouthXY),
    sourceHash:createHash('sha256').update(fs.readFileSync(path.join(source, key, 'layers.json'))).digest('hex'),
    expressions, parts,
  };
  fs.writeFileSync(path.join(out, key + '.json'), JSON.stringify(rig, null, 2) + '\n');
  console.log(rig.profile, parts.length, 'layers,', expressions.length, 'expressions');
}
