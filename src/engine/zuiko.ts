import type { Live2DPartMeta, ParamValues, RigManifest } from '../types/live2d';
import type { PerformanceFrame } from './expressions';

type Point = [number, number];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function ramp(v: number) {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
}

// The source drawing uses a 1752 × 2336 coordinate system. All meshes share
// the same body, neck and head transforms, including the stencil masks.
export function zuikoPose(p: ParamValues, rig: RigManifest, action?: PerformanceFrame) {
  const { canvasWidth: w, canvasHeight: h } = rig;
  const reiun = rig.profile === 'reiun';
  const point = ([u, v]: Point): Point => [u * w, v * h];
  const [cx, chin] = point(rig.headPivot);
  const [, collar] = point(rig.neckPivot);
  const [mx, my] = point(rig.mouthCenter);
  const yaw = p.ParamAngleX / 30, pitch = p.ParamAngleY / 30;
  const roll = p.ParamAngleZ * Math.PI / 240;
  const turn = p.ParamBodyAngleX / 15, lean = p.ParamBodyAngleZ * Math.PI / 390;
  const sway = p.ParamBinocularSwing * 0.155;
  const shift = 17 * turn;
  const breath = p.ParamBreath * 8 + p.ParamBodyAngleY * 0.65;
  function body(x: number, y: number): Point {
    const weight = clamp((1300 - y) / 790);
    const theta = lean * ramp((1390 - y) / 700);
    const dx = (x - cx) * (1 - 0.043 * Math.abs(turn) * weight);
    return [
      cx + shift * weight + dx * Math.cos(theta) - (y - 1030) * Math.sin(theta),
      1030 + dx * Math.sin(theta) + (y - 1030) * Math.cos(theta) - breath * weight,
    ];
  }
  function neck(x: number, y: number): Point {
    const blend = ramp((collar - y) / (collar - chin));
    return body(x + (yaw * 14 + roll * 20) * blend, y - pitch * 9 * blend);
  }
  const [hx, hy] = neck(cx, chin);
  const headAngle = roll + lean;
  const hc = Math.cos(headAngle), hs = Math.sin(headAngle);
  function head(x: number, y: number, depth: number): Point {
    const rx = x - cx, ry = y - chin;
    const dx = rx * (1 - yaw * yaw * 0.085) + yaw * depth;
    const dy = ry * (1 - pitch * pitch * 0.038) - pitch * depth * 0.58;
    return [hx + dx * hc - dy * hs, hy + dx * hs + dy * hc];
  }

  // The bottom of each strap and the optics follow the same rigid rotation.
  // Only the top of the straps stays attached to the collar.
  const [mountX, mountY] = body(cx, 530);
  const gearAngle = lean + sway;
  const gearSin = Math.sin(gearAngle), gearCos = Math.cos(gearAngle);
  function gear(x: number, y: number, strap: boolean): Point {
    const t = strap ? ramp((y - 520) / 255) : 1;
    const dx = x - cx, dy = y - 530;
    const [tx, ty] = body(x, y);
    return [
      tx + t * (mountX + dx * gearCos - dy * gearSin - tx),
      ty + t * (mountY + dx * gearSin + dy * gearCos - ty),
    ];
  }

  return (meta: Live2DPartMeta, base: Float32Array, dst: Float32Array) => {
    const id = meta.id, [px, py] = point(meta.pivot);
    const left = id.startsWith('eye_L') || id.endsWith('_L');
    const side = left ? 1 : -1;
    const [ex, ey] = point(left ? rig.eyeLCenter : rig.eyeRCenter);
    const open = left ? p.ParamEyeLOpen : p.ParamEyeROpen;
    const smile = left ? p.ParamEyeLSmile : p.ParamEyeRSmile;
    const a = p.ParamMouthOpenY, form = p.ParamMouthForm;
    const eye = id.startsWith('eye_'), lip = id.startsWith('mouth_');
    const upper = id.endsWith('lashes_upper'), lower = id.endsWith('lashes_lower');
    const closed = id.endsWith('_closed'), crease = id.endsWith('_crease');
    const glint = id.includes('highlight');
    const gaze = glint || id.endsWith('_iris') || id.endsWith('_starry');
    for (let i = 0; i < base.length; i += 2) {
      let x = base[i], y = base[i + 1];
      let pos: Point;
      if (id === 'body_inner' || id === 'neck_shadow') {
        // Extend skin underneath the jaw, tapering to zero at the collar.
        const tuck = ramp((collar - y) / 48);
        pos = neck(x + (id === 'neck_shadow' ? yaw * 4 : 0), y - 20 * tuck);
      } else if (id.startsWith('leg_')) {
        pos = body(x, y);
      } else if (id.startsWith('arm_')) {
        const angle = (left ? p.ParamArmL : p.ParamArmR) * -side * 0.24 * ramp((y - py) / 165);
        pos = body(px + (x - px) * Math.cos(angle) - (y - py) * Math.sin(angle),
                   py + (x - px) * Math.sin(angle) + (y - py) * Math.cos(angle));
      } else if (id === 'bow') {
        const flutter = ramp((y - py) / 110);
        pos = body(x + flutter * p.ParamRibbonSway * 9, y - flutter * breath * 0.18);
      } else if (id === 'binoculars' || id.startsWith('strap_')) {
        pos = gear(x, y, id !== 'binoculars');
      } else if (id === 'skirt_pleated' || id === 'jacket_torso' || id === 'jacket_back' || id === 'jacket_knot') {
        const skirt = id === 'skirt_pleated', knot = id === 'jacket_knot';
        const t = ramp((y - py) / (skirt ? 325 : knot ? 275 : 545));
        const shift = skirt ? 24 * p.ParamSkirtSway : knot ? 29 * p.ParamRibbonSway :
          20 * p.ParamSkirtSway + 26 * p.ParamRibbonSway;
        pos = body(x + t * shift, y - (x - cx) * t * shift / 1150);
      } else {
        let depth = 28;
        if (meta.atlasGrid && action) {
          if (id === 'expression_eyes') {
            const openness = x > cx ? p.ParamEyeLOpen : p.ParamEyeROpen;
            const lid = ey + 6;
            const brow = ramp((ey - y - 20) / 12);
            const squeeze = action.aperture * Math.max(0.02, openness);
            const lower = ramp((y - ey - 16) / 9);
            y += (lid - y) * (1 - squeeze) * (1 - brow) * (1 - lower) + action.brow * brow;
          } else if (id === 'expression_fx') {
            // Drift the breath puff and let the alarm marks rise independently.
            if (action.number === 21 && x < cx - 92) {
              x -= (action.mouth - 1) * 35;
              y -= (action.mouth - 1) * 12;
            } else if (Math.abs(x - cx) > 100 && y < ey) {
              y += action.brow * 2;
            } else if ((action.number === 45 || action.number === 47) && y > ey + 24) {
              y += action.tremble * ramp((y - ey - 24) / 50);
            }
          } else if (id === 'expression_mouth') {
            const showTongue = action.number === 60 && action.tongue >= 0.04;
            const dy = y - my;
            y = my + dy * action.mouth * (showTongue && dy > 0 ? action.tongue : 1) + action.tremble;
            depth = 25;
          }
        } else if (eye) {
          const aperture = Math.max(0.04, open);
          const lid = ey + 6 - smile * 4;
          if (gaze) {
            x += p.ParamEyeBallX * 10 + (glint ? p.ParamEyeJellyX * 1.5 : 0);
            y -= p.ParamEyeBallY * 7 + (glint ? p.ParamEyeJellyY * 1.25 : 0);
          } else if (closed) {
            y -= smile * 4;
          } else if (upper || crease) {
            y += (lid - ey + 17) * (1 - aperture) - smile * 2;
            if (upper) y += p.ParamLashWiggle * ramp((side * (x - ex) - 13) / 23) * 2;
          } else if (lower) {
            y += (lid - ey - 17) * (1 - aperture) - smile * 4;
          } else {
            y = lid + (y - lid) * aperture - smile * 4 * ramp((y - ey + 12) / 28);
          }
        } else if (id.startsWith('brow_')) {
          const height = left ? p.ParamBrowLY : p.ParamBrowRY;
          const angle = left ? p.ParamBrowLAngle : p.ParamBrowRAngle;
          const arch = left ? p.ParamBrowLForm : p.ParamBrowRForm;
          const u = (x - px) / 35;
          y += -height * 13 + side * u * angle * 10 - (1 - u * u) * arch * 6;
        } else if (lip) {
          const pout = id === 'mouth_pout';
          const u = (x - mx) / 27;
          const width = pout ? 1.05 - 0.24 * p.ParamMouthPucker :
            1 + (form - 0.25) * 0.25 - p.ParamMouthFunnel * 0.29 - p.ParamMouthPucker * 0.22;
          x = mx + (x - mx) * width + p.ParamMouthX * 9;
          if (!closed) y = my + (y - my) * (0.09 + a * 0.98) + a * 2;
          y -= (form - 0.25) * u * u * (closed ? 9 : 6);
          depth = 25;
        } else if (id === 'nose') {
          depth = 36;
        } else if (id === 'face_base') {
          depth = 7;
          const jaw = ramp((y - (reiun ? 345 : 390)) / 85);
          x += (x - cx) * 0.085 * p.ParamCheekPuff * Math.sin(jaw * Math.PI);
          y += jaw * a * 5;
        } else if (id.startsWith('ear_')) {
          depth = -6;
        } else if (id === 'back_hair' || id.startsWith('hair_side_')) {
          const rear = id === 'back_hair', t = ramp((y - 195) / (reiun ? rear ? 780 : 490 : 291));
          const mid = rear ? p.ParamHairBack1 : p.ParamHairSide1;
          const tip = rear ? p.ParamHairBack2 : p.ParamHairSide2;
          x += t * (mid * (1 - t) * 24 + tip * (rear ? reiun ? 54 : 12 : 17) * t);
          depth = rear ? -4 : 8 + t * 4;
        } else if (id === 'hair_bangs') {
          const t = ramp((y - 181) / 176);
          x += t * p.ParamHairFront * 13;
          depth = 8 + 12 * t;
        } else if (id === 'ahoge') {
          y += (x - px) * p.ParamAhoge * 0.058;
          depth = 8;
        }
        pos = head(x, y, depth);
      }
      dst[i] = pos[0];
      dst[i + 1] = pos[1];
    }
  };
}
