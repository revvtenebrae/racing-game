// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// race forward from a fresh grid, every car driven by the same AI that drives
// the rivals in a live game, so the frame is what a real race looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { aiDrive } from './car.js';
import { stepRace } from './race.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 0.5;
const PLAY_SECONDS = 22;
const END_LIMIT_SECONDS = 420;

/**
 * Set `race` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best lap to show.
 */
export function stageShot(name, race) {
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepRace(race, STEP, { steer: 0, throttle: 0, brake: 0, handbrake: false });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(limit / STEP);
  for (let i = 0; i < steps; i += 1) {
    // The player's car is driven by the AI here, exactly as a rival is.
    const drive = aiDrive(race.player, race.cars, STEP);
    stepRace(race, STEP, drive);
    if (race.phase === 'finished') break;
  }
  const over = race.phase === 'finished';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: race.bestLap };
}
