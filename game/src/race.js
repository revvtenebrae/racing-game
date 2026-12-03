// The race itself: the grid, the countdown, laps, positions and the clock.
// A lap only counts when the car crosses every checkpoint in order, so cutting
// a corner can never steal a lap; the finish line means the end of lap 5.
import { CHECKPOINT_INDICES, START_INDEX, TRACK_COUNT, TRACK_LENGTH, TRACK_SAMPLES } from './track.js';
import { PLAYER_CAR, RIVALS, STEP, TOTAL_LAPS } from './config.js';
import { aiDrive, createCar, separateCars, stepCar } from './car.js';

export const RACE_COUNTDOWN = 'countdown';
export const RACE_RUNNING = 'running';
export const RACE_FINISHED = 'finished';

/** A fresh race: the player picks a car, the rivals take the other three. */
export function createRace(playerChoice) {
  const defs = [PLAYER_CAR, ...RIVALS];
  const order = [playerChoice, ...defs.map((_, i) => i).filter((i) => i !== playerChoice)];
  const cars = order.map((defIndex, slot) => createCar(defs[defIndex], slot, START_INDEX));
  return {
    cars,
    player: cars[0],
    phase: RACE_COUNTDOWN,
    countdown: 3.2,
    raceTime: 0,
    lapStart: 0,
    currentLap: 1,
    bestLap: 0,
    lastLap: 0,
    lapTimes: [],
    positions: [1, 2, 3, 4],
    winner: null,
    particles: [],
    message: '',
    messageTime: 0,
  };
}

/** A car's total progress: laps done plus distance along the current lap. */
function totalProgress(car) {
  const s = TRACK_SAMPLES[car.sample];
  return (car.lap - 1) * TRACK_LENGTH + s.distance;
}

/** Rank the cars by progress; ties go to the one further along the lap. */
function rankCars(race) {
  const order = race.cars.map((car, i) => ({ car, i }));
  order.sort((a, b) => totalProgress(b.car) - totalProgress(a.car));
  race.positions = new Array(race.cars.length);
  order.forEach((entry, place) => {
    race.positions[entry.i] = place + 1;
  });
}

/** The player's standing, 1st to 4th. */
export function playerPosition(race) {
  return race.positions[0];
}

/** Advance the race one fixed step; `drive` is the player's input. */
export function stepRace(race, dt, drive) {
  if (race.phase === RACE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = RACE_RUNNING;
      race.lapStart = 0;
    }
    // The grid holds still under the lights; rivals rev but do not move.
    return;
  }
  if (race.phase === RACE_FINISHED) {
    // The field cruises on after the flag so the results screen stays alive.
    race.cars.forEach((car, i) => {
      if (!car.finished) stepCar(car, dt, aiDrive(car, race.cars, dt));
      else stepCar(car, dt, { steer: 0, throttle: 0.4, brake: 0, handbrake: false });
    });
    separateCars(race.cars);
    stepParticles(race, dt);
    return;
  }

  race.raceTime += dt;
  const player = race.player;
  // Remember each car's sample before it moves: the start-line crossing is
  // the jump from the end of the sample list back to its start.
  const prevSamples = race.cars.map((car) => car.sample);
  stepCar(player, dt, race.countdown > 0 ? { steer: 0, throttle: 0, brake: 0, handbrake: false } : drive);
  for (let i = 1; i < race.cars.length; i += 1) {
    stepCar(race.cars[i], dt, aiDrive(race.cars[i], race.cars, dt));
  }
  separateCars(race.cars);

  for (let ci = 0; ci < race.cars.length; ci += 1) {
    const car = race.cars[ci];
    const prev = prevSamples[ci];
    car.lapProgress = totalProgress(car);
    // Crossing the start line with every checkpoint visited completes a lap.
    const crossedStart = prev > TRACK_COUNT - 60 && car.sample < 60;
    if (crossedStart && car.sector >= CHECKPOINT_INDICES.length - 1) {
      const lapTime = race.raceTime - race.lapStart;
      car.sector = 0;
      car.lap += 1;
      if (car === player) {
        race.lapStart = race.raceTime;
        race.currentLap = Math.min(car.lap, TOTAL_LAPS);
        race.lastLap = lapTime;
        race.lapTimes.push(lapTime);
        if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
        race.message = car.lap > TOTAL_LAPS ? 'FINISH!' : `LAP ${car.lap - 1} — ${formatTime(lapTime)}`;
        race.messageTime = 2.4;
      }
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime;
        if (car === player) {
          race.phase = RACE_FINISHED;
          race.winner = playerPosition(race) === 1 ? 'player' : 'rival';
        }
      }
    }
    // Checkpoints advance in order; one missed means the lap cannot count yet.
    const next = (car.sector + 1) % CHECKPOINT_INDICES.length;
    const cp = CHECKPOINT_INDICES[next];
    const wrapped = Math.abs(car.sample - cp) < 26
      || (prev > TRACK_COUNT - 26 && cp < 26 && car.sample < 26)
      || (cp > TRACK_COUNT - 26 && prev < 26 && car.sample > TRACK_COUNT - 26);
    if (next !== 0 && wrapped) car.sector = next;
    else if (next === 0 && crossedStart && car.sector >= CHECKPOINT_INDICES.length - 1) car.sector = 0;
  }

  rankCars(race);
  if (race.messageTime > 0) race.messageTime -= dt;
  stepParticles(race, dt);
}

/** Dust behind a drifting or off-track car, and spray at the start. */
function stepParticles(race, dt) {
  for (const car of race.cars) {
    if (car.smoke > 0) {
      race.particles.push({
        x: car.x - Math.cos(car.angle) * 26 + (Math.random() - 0.5) * 14,
        y: car.y - Math.sin(car.angle) * 26 + (Math.random() - 0.5) * 14,
        life: 0.7,
        max: 0.7,
        size: 7 + Math.random() * 8,
      });
    }
  }
  race.particles = race.particles.filter((p) => {
    p.life -= dt;
    return p.life > 0;
  });
}

/** A lap time as M:SS.mmm. */
export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
