
import { Keyframe } from './types';

/**
 * Solves a cubic Bezier curve for y given x using Newton's method.
 * Standard implementation for animation curve solving.
 */
const solveBezier = (x: number, p1x: number, p1y: number, p2x: number, p2y: number): number => {
  if (p1x === p1y && p2x === p2y) return x; // Linear shortcut

  const unitBezier = (t: number, p1: number, p2: number) => {
    return 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  };

  // Find t for given x
  let t = x;
  for (let i = 0; i < 8; i++) {
    const xAtT = unitBezier(t, p1x, p2x) - x;
    if (Math.abs(xAtT) < 1e-6) break;
    // Derivative (approx)
    const dxAtT = (unitBezier(t + 1e-6, p1x, p2x) - unitBezier(t, p1x, p2x)) / 1e-6;
    t -= xAtT / dxAtT;
  }
  
  return unitBezier(t, p1y, p2y);
};

export const TIMELINE_KEYFRAME_ENGINE = {
  getInterpolatedValue: (keyframes: Keyframe[] | undefined, time: number, defaultValue: number): number => {
    if (!keyframes || keyframes.length === 0) return defaultValue;
    if (time <= keyframes[0].time) return keyframes[0].value;
    if (time >= keyframes[keyframes.length - 1].time) return keyframes[keyframes.length - 1].value;

    for (let i = 0; i < keyframes.length - 1; i++) {
      const k1 = keyframes[i];
      const k2 = keyframes[i + 1];
      if (time >= k1.time && time <= k2.time) {
        const t = (time - k1.time) / (k2.time - k1.time);
        
        if (k1.easing === 'linear') {
          return k1.value + (k2.value - k1.value) * t;
        }

        let p1x = 0, p1y = 0, p2x = 1, p2y = 1;

        if (k1.easing === 'bezier' && k1.handleOut && k2.handleIn) {
          const duration = k2.time - k1.time;
          const valRange = k2.value - k1.value || 1;
          p1x = k1.handleOut.x / duration;
          p1y = k1.handleOut.y / valRange;
          p2x = 1 + (k2.handleIn.x / duration);
          p2y = 1 + (k2.handleIn.y / valRange);
        } else {
          // Preset mappings
          switch (k1.easing) {
            case 'ease-in': p1x = 0.42; p1y = 0; p2x = 1; p2y = 1; break;
            case 'ease-out': p1x = 0; p1y = 0; p2x = 0.58; p2y = 1; break;
            case 'ease-in-out': p1x = 0.42; p1y = 0; p2x = 0.58; p2y = 1; break;
          }
        }

        const y = solveBezier(t, Math.max(0, Math.min(1, p1x)), p1y, Math.max(0, Math.min(1, p2x)), p2y);
        return k1.value + (k2.value - k1.value) * y;
      }
    }
    return defaultValue;
  }
};
