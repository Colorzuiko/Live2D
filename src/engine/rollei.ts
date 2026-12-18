import type { Live2DPartMeta, ParamValues, RigManifest } from '../types/live2d';
import type { PerformanceFrame } from './expressions';

type Motion = ParamValues & Partial<Record<
  'ParamBreezeX' | 'ParamBreezeY' | 'ParamBangsFlow' | 'ParamStrandFlow', number
>>;
type Feature = {
  dx?: number; dy?: number; sx?: number; sy?: number; roll?: number;
  gazeX?: number; gazeY?: number; opacity?: number; tone?: number;
};

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
const rad = Math.PI / 180;

// Registered source pixels. Both views have their own eye centers, plates, and neck.
export function rolleiPose(rig: RigManifest, p: Motion, t: number, frame?: PerformanceFrame) {
  const side = rig.profile === 'rollei45';
  const n = frame?.number ?? 0;
  const pose = rig.expressions?.[n - 1]?.pose;
  const features = new Map<string, Feature>();
  const put = (id: string, feature: Feature) => features.set(id, feature);
  const skin = pose?.tone;
  const gx = clamp((pose?.gazeX ?? 0) + p.ParamEyeBallX, -1, 1);
  const gy = clamp((pose?.gazeY ?? 0) - p.ParamEyeBallY, -1, 1);
  const tremble = frame?.tremble ?? 0;
  const blush = Math.max(p.ParamCheek, pose?.blush ?? 0);

  for (const s of ['R', 'L'] as const) {
    const d = s === 'R' ? -1 : 1;
    const far = side && s === 'R';
    const eye = pose?.eye ?? 'Open';
    const fx = (kind: string, f: Feature) => put('FX_' + s + '_' + kind, f);
    put('Brow_' + s, {
      dy: -(pose?.lift ?? 0) - d * (pose?.uneven ?? 0) - p[`ParamBrow${s}Y`] * 13 + (frame?.brow ?? 0),
      roll: -d * ((pose?.incline ?? 0) * rad + p[`ParamBrow${s}Angle`] * .4),
      sy: 1 + p[`ParamBrow${s}Form`] * .4,
    });
    if (blush) fx('blush', { opacity: blush * .78, dx: d * p.ParamCheekPuff * 2 });
    if (['bar', 'caret', 'spiral', 'squeeze'].includes(eye)) {
      fx(eye, { tone: 4, roll: eye === 'spiral' ? d * t * 2.6 : 0 });
    } else {
      const open = p[`ParamEye${s}Open`];
      const happy = pose?.wink || p[`ParamEye${s}Smile`] > .45;
      const fixed = eye === 'Closed' || eye === 'Joy';
      const shape = fixed ? eye : open < .15 ? (happy ? 'Joy' : 'Closed')
        : open < .37 ? 'Slit' : open < .62 ? 'Half' : open < .8 && eye === 'Open' ? 'Soft' : eye;
      const closed = shape === 'Closed' || shape === 'Joy';
      const scale = n === 1 ? .88 : n === 47 ? .76 : n === 16 ? .86 : n === 42 ? .79 : 1;
      put('Eye_' + s + '_' + shape, {
        gazeX: closed ? 0 : gx, gazeY: closed ? 0 : gy,
        sy: closed ? 1 : scale * clamp(open, .84, 1.2) * (frame?.aperture ?? 1),
        sx: n === 23 ? .96 : 1, roll: n === 28 ? -d * .19 : n === 47 ? d * .12 : 0,
        tone: skin === 'pale' ? 5 : 0,
      });
      const star = Math.max(p.ParamEyeStarry, pose?.star ? .76 + Math.sin(t * 5) * .23 : 0);
      if (!closed && open > .6 && star > 0) fx('star', { opacity: star });
    }
    if ((pose?.sweat ?? 0) > (d > 0 ? 0 : 1)) {
      fx('sweat', { dx: side ? (far ? 17 : -8) : -d * 14,
        dy: 2.4 * Math.sin(2.4 * t) + (d > 0 ? 0 : 3), sx: d > 0 ? 1 : .78, sy: d > 0 ? 1 : .78 });
    }
    if (pose?.tears) {
      fx('pool', { opacity: .75 });
      fx('stream', { dx: far ? 4 : 0, dy: Math.sin(t * 5) * 2, roll: far ? -.32 : 0 });
    }
  }

  const open = p.ParamMouthOpenY, form = p.ParamMouthForm;
  const voiced = open > .055;
  const tongue = frame?.tongue ?? 0;
  let mouth = pose?.mouth ?? (form < -.2 ? 'Frown' : form < .12 ? 'Line' : 'Smile');
  let sx = pose?.lipWidth ?? 1, sy = frame?.mouth ?? 1;
  if (mouth === 'Tongue') {
    if (tongue < .03) mouth = 'Smile';
    else sy *= [.41, .72, 1][Math.min(2, Math.floor(tongue * 3))];
  }
  if (n === 22) sy *= 1.57;
  if (n === 32) sy *= .73;
  if (voiced) {
    const round = p.ParamMouthPucker + p.ParamMouthFunnel > .52;
    mouth = round ? 'O' : open < .25 ? 'Part' : form < -.2 ? 'Worry' : open > .74 ? 'Laugh' : 'Speak';
    sx = round ? 1 - .24 * p.ParamMouthPucker : 1 + .22 * form;
    sy = .37 + .81 * open;
  } else if (frame?.speaking) {
    mouth = 'Line'; sx = sy = 1;
  }
  put('Mouth_' + mouth, {
    dx: tremble + p.ParamMouthX * 5, sx, sy, roll: voiced ? 0 : (pose?.lipTilt ?? 0) * rad,
  });

  const neckX = rig.neckPivot[0] * rig.canvasWidth, neckY = rig.neckPivot[1] * rig.canvasHeight;
  const breath = p.ParamBreath - .5;
  const rise = breath * 10 + p.ParamBodyAngleY * .8;
  const lean = p.ParamBodyAngleZ * .006, roll = p.ParamAngleZ * .0031;
  const flow = p.ParamStrandFlow ?? 1, bangs = p.ParamBangsFlow ?? 1;
  const windX = p.ParamBreezeX ?? 0, windY = p.ParamBreezeY ?? 0;
  const tone = skin === 'shadow' ? 1 : skin === 'blue' ? 2 : skin === 'pale' ? 3 : 0;

  return (part: Live2DPartMeta, src: Float32Array, dst: Float32Array) => {
    const { id, bounds, hair } = part;
    const feature = features.get(id);
    if (part.group === 'face' && !feature) return { opacity: 0, ledGlow: 0, cheekBlush: 0, sparkleBoost: 0 };
    const angle = feature?.roll ?? 0;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2;
    const anchor = bounds.y + part.pivot[1] * bounds.h;
    const sign = id.endsWith('_L') ? 1 : id.endsWith('_R') ? -1 : 0;
    const fringe = hair?.kind === 'fringe';
    const light = hair?.kind === 'fine' || hair?.kind === 'wisp';
    const mid = fringe ? p.ParamHairFront : light || hair?.kind === 'lock' ? p.ParamHairSide1 : p.ParamHairBack1;
    const tip = fringe ? p.ParamHairFront : light || hair?.kind === 'lock' ? p.ParamHairSide2 : p.ParamHairBack2;
    for (let i = 0; i < src.length; i += 2) {
      let x = src[i], y = src[i+1];
      if (feature) {
        let u = x - cx, v = y - cy;
        if (feature.gazeX || feature.gazeY) {
          const a = u / bounds.w + .5, b = v / bounds.h + .5;
          // Pin lashes and corners while moving the iris inside this lid drawing.
          const w = smooth(a / .34) * smooth((1 - a) / .33) * smooth((b - .12) / .38) * smooth((1 - b) / .30);
          u += w * (feature.gazeX ?? 0) * bounds.w * .081;
          v += w * (feature.gazeY ?? 0) * bounds.h * .072;
        }
        u *= feature.sx ?? 1; v *= feature.sy ?? 1;
        x = cx + cos * u - sin * v + (feature.dx ?? 0);
        y = cy + sin * u + cos * v + (feature.dy ?? 0);
      }
      // Use one continuous field across the collar, both mantle pieces, and sleeves.
      const head = smooth((630 - y) / 90), torso = smooth((1570 - y) / 870);
      const dx = x - neckX, dy = y - neckY;
      const a = roll * head, b = lean * torso;
      const hx = dx * Math.cos(a) - dy * Math.sin(a) + head * p.ParamAngleX * .33;
      const hy = dy * Math.cos(a) + dx * Math.sin(a) - head * p.ParamAngleY * .22 + neckY - 1100;
      let X = neckX + hx * Math.cos(b) - hy * Math.sin(b) + torso * p.ParamBodyAngleX;
      let Y = 1100 + hy * Math.cos(b) + hx * Math.sin(b) - torso * rise;
      if (hair) {
        const length = bounds.y + bounds.h - anchor;
        const z = clamp((y - anchor) / length);
        const phase = (hair.kind === 'fine' ? .2 : light ? .55 : 1) + .42 * sign + z * (light ? 1.42 : 1.96);
        const gust = windX * Math.cos(phase) - windY * Math.sin(phase);
        const pull = mid + (tip - mid) * z;
        const gain = (fringe ? bangs : flow) * hair.amplitude;
        const bend = gain * z * z * (1.45 - .45 * z) * Math.tanh(3.2 * pull + gust * (light ? 1.1 : .82));
        X += bend;
        Y -= .5 * bend * bend / length;
      } else if (id === 'Vestment') {
        X += p.ParamSkirtSway * 16 * smooth((y - 1140) / 720) * smooth((2050 - y) / 140);
      }
      dst[i] = X; dst[i+1] = Y;
    }
    return { opacity: feature?.opacity ?? 1, ledGlow: 0, cheekBlush: 0, sparkleBoost: 0,
      tone: id === 'Face' ? (side && tone > 0 ? -tone : tone) : feature?.tone ?? 0 };
  };
}
