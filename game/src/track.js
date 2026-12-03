// The cliff circuit: a closed Catmull-Rom loop through TRACK_POINTS, sampled into
// a dense centreline the cars, the renderer and the minimap all share. A car's
// progress is its nearest sample index, so laps, positions and off-track checks
// all read off the same line.
import { CHECKPOINTS, ROAD_HALF, TRACK_POINTS } from './config.js';

/** Samples per segment between two control points. */
const SAMPLES_PER_SEGMENT = 44;

/** Catmull-Rom through four points, t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed loop into points with a heading and a running distance. */
function sampleLoop() {
  const points = TRACK_POINTS;
  const n = points.length;
  const samples = [];
  let distance = 0;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      if (samples.length > 0) {
        const prev = samples[samples.length - 1];
        distance += Math.hypot(x - prev.x, y - prev.y);
      }
      samples.push({ x, y, angle: 0, distance });
    }
  }
  const total = distance + Math.hypot(samples[0].x - samples[samples.length - 1].x, samples[0].y - samples[samples.length - 1].y);
  for (let i = 0; i < samples.length; i += 1) {
    const next = samples[(i + 1) % samples.length];
    samples[i].angle = Math.atan2(next.y - samples[i].y, next.x - samples[i].x);
  }
  return { samples, total };
}

const loop = sampleLoop();

export const TRACK_SAMPLES = loop.samples;
export const TRACK_LENGTH = loop.total;
export const TRACK_COUNT = loop.samples.length;

/** The start/finish line sits at sample 0, on the bottom straight. */
export const START_INDEX = 0;

/** Sample indices of the lap checkpoints, evenly spaced around the loop. */
export const CHECKPOINT_INDICES = [];
for (let i = 0; i < CHECKPOINTS; i += 1) {
  CHECKPOINT_INDICES.push(Math.floor((i * TRACK_COUNT) / CHECKPOINTS));
}

/**
 * The sample nearest (x, y), searched in a window around `hint` so a car never
 * snaps across the loop. Returns { index, distance }.
 */
export function nearestSample(x, y, hint) {
  const window = 48;
  let best = hint;
  let bestDist = Infinity;
  for (let d = -window; d <= window; d += 1) {
    const i = (((hint + d) % TRACK_COUNT) + TRACK_COUNT) % TRACK_COUNT;
    const s = TRACK_SAMPLES[i];
    const dist = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** True when (x, y) is off the asphalt, past the road edge plus a margin. */
export function isOffTrack(x, y, hint) {
  return nearestSample(x, y, hint).distance > ROAD_HALF + 10;
}

/** How sharply the road bends `ahead` samples past `index` (radians per sample). */
export function bendAhead(index, ahead) {
  const a = TRACK_SAMPLES[index].angle;
  const b = TRACK_SAMPLES[(index + ahead) % TRACK_COUNT].angle;
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff;
}
