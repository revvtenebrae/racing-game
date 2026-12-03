// One car on the circuit: its body, its speed and heading, and how it moves.
// The player steers with keys; rivals steer themselves toward a point ahead on
// the centreline and brake for corners they can see coming.
import { FIELD, KMH, OFFTRACK_MARGIN, ROAD_HALF } from './config.js';
import { bendAhead, nearestSample, TRACK_COUNT, TRACK_SAMPLES } from './track.js';

/** Build a car from a definition, placed on the grid behind the start line. */
export function createCar(def, gridSlot, startIndex) {
  const back = 34 + gridSlot * 46;
  const side = gridSlot % 2 === 0 ? -22 : 22;
  const s = TRACK_SAMPLES[startIndex];
  const backSamples = Math.round(back / 4);
  const behind = TRACK_SAMPLES[(startIndex - backSamples + TRACK_COUNT) % TRACK_COUNT];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  return {
    def,
    x: behind.x + nx * side,
    y: behind.y + ny * side,
    angle: s.angle,
    speed: 0,
    sample: startIndex,
    lapProgress: 0,
    sector: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    offTrack: false,
    drift: 0,
    smoke: 0,
  };
}

/** Normalise an angle difference into [-PI, PI]. */
function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Advance one car one fixed step. `drive` is { steer: -1..1, throttle: 0..1,
 * brake: 0..1, handbrake: bool }. Returns true while the car is drifting.
 */
export function stepCar(car, dt, drive) {
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.distance > ROAD_HALF + OFFTRACK_MARGIN;

  const maxSpeed = car.offTrack ? car.def.topSpeed * 0.34 : car.def.topSpeed;
  if (drive.throttle > 0) car.speed += car.def.accel * drive.throttle * dt;
  if (drive.brake > 0) car.speed -= car.def.brake * drive.brake * dt;
  if (drive.handbrake) car.speed -= car.def.brake * 0.9 * dt;
  // Rolling drag, heavier off the road and on grass.
  car.speed -= car.speed * (car.offTrack ? 1.15 : 0.22) * dt;
  if (car.speed < -130) car.speed = -130;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < 0 && drive.throttle <= 0 && drive.brake <= 0) car.speed = 0;

  // Steering bites harder the faster the car goes, then fades near top speed;
  // a handbrake turn swings the tail out and reads as a drift.
  const speedFactor = Math.min(Math.abs(car.speed) / 260, 1);
  const steerRate = car.def.grip * speedFactor * (drive.handbrake ? 1.7 : 1);
  car.angle += drive.steer * steerRate * dt * (car.speed < 0 ? -1 : 1);
  const drifting = drive.handbrake && Math.abs(car.speed) > 180
    || Math.abs(drive.steer) > 0.85 && Math.abs(car.speed) > 420;
  car.drift = drifting ? Math.min(car.drift + dt * 4, 1) : Math.max(car.drift - dt * 3, 0);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  // The field has walls: a car that misses a corner slides along the edge
  // instead of driving off the world and never coming back.
  const margin = 24;
  if (car.x < margin || car.x > FIELD.width - margin || car.y < margin || car.y > FIELD.height - margin) {
    car.x = Math.max(margin, Math.min(FIELD.width - margin, car.x));
    car.y = Math.max(margin, Math.min(FIELD.height - margin, car.y));
    car.speed *= 0.82;
  }
  car.smoke = Math.max(0, car.smoke - dt);
  if (car.drift > 0.4 || car.offTrack && Math.abs(car.speed) > 120) car.smoke = 0.12;
  return drifting;
}

/** What the speedometer shows, in km/h. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * KMH);
}

/**
 * Drive a rival: aim at a point ahead on the centreline (offset to its own
 * racing line), brake early when the road bends, and ease off when it is
 * closing on the car ahead so the field stays close for a whole race.
 */
export function aiDrive(car, cars, dt) {
  const look = 26 + Math.floor(Math.abs(car.speed) / 26);
  const target = TRACK_SAMPLES[(car.sample + look) % TRACK_COUNT];
  const offset = car.def.offset ?? 0;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * offset;
  const ty = target.y + ny * offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(car.angle, want) * 2.4));

  // The bend 40 samples ahead decides the corner speed; brake before it.
  const bend = Math.abs(bendAhead(car.sample, 40));
  const cornerSpeed = 540 - Math.min(bend * 900, 330);
  let targetSpeed = Math.min(car.def.topSpeed, cornerSpeed);

  // Rubber band: a rival far behind the player hurries, one far ahead eases.
  const player = cars[0];
  if (car !== player && player) {
    const gap = player.lapProgress - car.lapProgress;
    if (gap > 260) targetSpeed = Math.min(car.def.topSpeed, targetSpeed + 46);
    else if (gap < -260) targetSpeed = Math.max(300, targetSpeed - 40);
  }

  // Lift off when about to run into the car ahead.
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    if (dist < 74 && ahead > 0) targetSpeed = Math.min(targetSpeed, Math.max(240, other.speed - 30));
  }

  return {
    steer,
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed + 26 ? 1 : 0,
    handbrake: false,
  };
}

/** Push two overlapping cars apart so the field cannot stack into one spot. */
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 44;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        a.speed *= 0.985;
        b.speed *= 0.985;
      }
    }
  }
}
