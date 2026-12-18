import type { ExpressionAction, ParamValues } from '../types/live2d';

export interface PerformanceFrame {
  number: number;
  previous?: number;
  strength: number;
  brow: number;
  aperture: number;
  mouth: number;
  tremble: number;
  tongue: number;
  speaking: boolean;
}

export interface ExpressionPlayback {
  number: number;
  start: number;
  sigh?: boolean;
  blink?: boolean;
  previous?: number;
}

export function expressionId(value: string | number) {
  const raw = String(value);
  return /^([1-9]|[0-5]\d|60)$/.test(raw) && Number(raw) > 0 ? raw.padStart(2, '0') : null;
}

declare global {
  interface Window {
    rollei?: NonNullable<Window['reiun']>;
    phebe?: NonNullable<Window['reiun']>;
    reiun?: {
      list(): ExpressionAction[];
      play(value: number | string): boolean;
      reset(): void;
      readonly active: string | null;
    }
  }
}

const ease = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
const stillEyes = new Set([28, 38, 43, 47, 57, 58, 59]);
const alarm = new Set([7, 10, 17, 18, 24, 29, 44, 45, 46, 49, 50, 58, 59]);
const soft = new Set([2, 5, 9, 14, 15, 21, 22, 26, 35, 36, 37, 54]);
const shake = new Set([4, 10, 11, 13, 17, 18, 28, 32, 38, 45, 47, 50, 51, 59]);

// Atlas features carry the drawn emotion. Mesh motion plays once, then idles
// in the selected expression. Deliberately keep the body on its own timeline.
export function sampleAction(action: ExpressionPlayback, now: number, p: ParamValues, speaking: boolean, repeat = true) {
  const n = action.number;
  const t = Math.max(0, (now - action.start) / 1000);
  const wink = n === 53 || n === 60;
  const quick = alarm.has(n);
  const slow = soft.has(n);
  const duration = quick ? 0.14 : slow ? 0.38 : 0.23;
  const strength = ease(t / duration);
  const accent = Math.sin(Math.PI * ease(t / (duration * 2.7)));
  const flutter = shake.has(n) ? Math.sin(t * 34) * Math.exp(-1.8 * t) : 0;
  const laugh = [7, 29, 38, 47, 48].includes(n) ? Math.sin(t * 17) * Math.exp(-1.45 * t) : 0;
  const sigh = (action.sigh ?? n === 21) ? Math.sin(Math.PI * ease(t / 1.35)) : 0;
  const cycle = repeat ? t % 4.2 : t;
  if (wink) {
    // Frame 0: both open. Frames 1–3: half, shut, half on her left only.
    const phase = Math.max(0, Math.min(1, (cycle - 0.28) / 0.56));
    p.ParamEyeLOpen = Math.cos(phase * Math.PI) ** 2;
    p.ParamEyeROpen = 1;
  } else {
    p.ParamEyeLOpen = p.ParamEyeROpen = 1;
  }
  const tongue = n === 60 ? ease((cycle - 0.32) / 0.36) * (1 - ease((cycle - 0.86) / 0.24)) : 0;
  if (!speaking) p.ParamMouthOpenY = 0;
  p.ParamCheek = [5, 10, 38, 54, 55].includes(n) ? 0.6 * strength : 0;
  p.ParamCheekPuff = [23, 55].includes(n) ? 0.6 * strength : 0;
  const frame: PerformanceFrame = {
    number: n, previous: action.previous, strength, tongue, speaking,
    brow: (quick ? -4 : slow ? 2.8 : n >= 29 && n <= 43 ? -2 : 2) * accent + flutter,
    aperture: 1 + (quick ? 0.15 : -0.1) * accent - 0.22 * sigh,
    mouth: 0.65 + 0.35 * strength + 0.17 * accent + 0.16 * laugh + 0.33 * sigh,
    tremble: flutter * 1.9,
  };
  return { frame, allowBlink: action.blink ?? (!wink && !stillEyes.has(n)) };
}
