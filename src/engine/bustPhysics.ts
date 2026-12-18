// Adapted from Live2D Forge, stepBust and topwearDeform (MIT, © 2026 Peng Xiao).
// https://github.com/pengx17/live2d-forge/blob/dbe5c02ea8b174c647b38ab6a19c6749e6760529/stage/k2d/engine.js#L657-L757
// License distributed in public/live2d-forge-LICENSE.txt.
import type { ParamValues, PhysicsConfig, RigManifest, StudioCharacter } from '../types/live2d';

export const BUST_DEFAULTS = {
  bustEnabled: true,
  bustStrength: 1,
  bustDamping: 0.55,
  bustFrequency: 1.65,
};

const limit = (x: number, bound = 1) => Math.max(-bound, Math.min(bound, x));

class Spring {
  value = 0;
  velocity = 0;

  advance(target: number, omega: number, damping: number, h: number) {
    const acceleration = omega * omega * (target - this.value) - 2 * damping * omega * this.velocity;
    this.velocity += acceleration * h;
    this.value += this.velocity * h;
  }

  reset() {
    this.value = this.velocity = 0;
  }
}

// Inputs are angles in degrees. Outputs are normalized local displacements,
// converted to canvas pixels by each garment's precomputed vertex weights.
export class BustPhysics {
  private rx = new Spring();
  private ry = new Spring();
  private lx = new Spring();
  private ly = new Spring();
  private previous: { turn: number; lift: number; roll: number } | null = null;

  reset() {
    this.previous = null;
    this.rx.reset();
    this.ry.reset();
    this.lx.reset();
    this.ly.reset();
  }

  update(dt: number, p: ParamValues, config: PhysicsConfig) {
    p.ParamBustRX = p.ParamBustRY = p.ParamBustLX = p.ParamBustLY = 0;
    if (!config.enabled || !config.bustEnabled || config.bustStrength <= 0 || !(dt > 0) || dt > 0.12) {
      this.reset();
      return;
    }

    const turn = p.ParamBodyAngleX + 0.18 * p.ParamAngleX;
    const lift = p.ParamBodyAngleY + 0.16 * p.ParamAngleY;
    const roll = p.ParamBodyAngleZ;
    const last = this.previous;
    this.previous = { turn, lift, roll };
    if (!last) return; // Anchor to the current pose after model changes or re-enabling.

    const rollSpeed = (roll - last.roll) / dt;
    const x = limit(-0.018 * (turn - last.turn) / dt - 0.014 * rollSpeed);
    const breath = config.breathEnabled ? (0.5 - p.ParamBreath) * 0.32 : 0;
    const y = limit(0.029 * (lift - last.lift) / dt + breath);
    const rollLag = limit(rollSpeed * 0.007, 0.23);
    const omega = 2 * Math.PI * config.bustFrequency;
    const steps = Math.ceil(dt * 120);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.rx.advance(x, omega, config.bustDamping, h);
      this.ry.advance(limit(y + rollLag), omega, config.bustDamping, h);
      this.lx.advance(x, omega * 1.04, config.bustDamping, h);
      this.ly.advance(limit(y - rollLag), omega * 1.04, config.bustDamping, h);
    }
    const strength = Math.min(config.bustStrength, 1.5);
    p.ParamBustRX = strength * limit(this.rx.value);
    p.ParamBustRY = strength * limit(this.ry.value);
    p.ParamBustLX = strength * limit(this.lx.value);
    p.ParamBustLY = strength * limit(this.ly.value);
  }
}

interface Garment {
  centerX: number;
  centerY: number;
  spacing: number;
  radiusX: number;
  radiusY: number;
  layers: Record<string, number>;
}

// Model-space coordinates in each source rig. Positive X is viewer-right.
const garments: Partial<Record<StudioCharacter['id'], Garment>> = {
  rollei: {
    centerX: 875, centerY: 823, spacing: 85, radiusX: 127, radiusY: 139,
    layers: { Vestment: 1, Mantle: .45 },
  },
  rollei45: {
    centerX: 822, centerY: 809, spacing: 72, radiusX: 115, radiusY: 133,
    layers: { Vestment: 1, Mantle_Front: .45 },
  },
  reiun: {
    centerX: 887, centerY: 657, spacing: 78, radiusX: 130, radiusY: 142,
    layers: { body_inner: 1, bow: 0.32 },
  },
  zuiko: {
    centerX: 874, centerY: 689, spacing: 86, radiusX: 135, radiusY: 140,
    layers: { body_inner: 1, strap_R: 0.2, strap_L: 0.2 },
  },
  langcore: {
    centerX: 432, centerY: 536, spacing: 52, radiusX: 88, radiusY: 83,
    layers: { body_inner: 1, jacket_torso: 0.34 },
  },
};

export function bustWeights(rig: RigManifest, id: string, vertices: Float32Array) {
  const region = garments[rig.profile ?? 'langcore'];
  const influence = region?.layers[id];
  if (!region || typeof influence !== 'number' || influence <= 0) return undefined;
  const weights = new Float32Array(vertices.length);
  const scale = region.radiusY * 0.078 * influence;
  for (let i = 0; i < vertices.length; i += 2) {
    const x = vertices[i] - region.centerX;
    const y = (vertices[i + 1] - region.centerY) / region.radiusY;
    const right = (x + region.spacing) / region.radiusX;
    const left = (x - region.spacing) / region.radiusX;
    // Compact elliptical falloff pins the collar, shoulders and waistband.
    weights[i] = scale * Math.max(0, 1 - right * right - y * y) ** 1.5;
    weights[i + 1] = scale * Math.max(0, 1 - left * left - y * y) ** 1.5;
  }
  return weights;
}

export function applyBustMotion(dst: Float32Array, weights: Float32Array, p: ParamValues) {
  for (let i = 0; i < dst.length; i += 2) {
    const r = weights[i], l = weights[i + 1];
    dst[i] += 0.8 * (r * p.ParamBustRX + l * p.ParamBustLX);
    dst[i + 1] += r * p.ParamBustRY + l * p.ParamBustLY;
  }
}
