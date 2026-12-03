// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and race over.
//
// ?shot=start|play|end stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRace, RACE_FINISHED, stepRace } from './race.js';
import { aiDrive } from './car.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, titleHit } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

/** The staged screenshot scenes: no loop, no input, just the race played out. */
function runShot(name) {
  const race = createRace(0);
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, 0, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The live game: title, countdown, race, results — driven by keys and mouse. */
function runGame() {
  const input = createInput(canvas);
  let race = createRace(0);
  let screen = SCREEN_TITLE;
  let choice = 0;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(choice);
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Lights out. Race the Tanjung Senja Grand Prix, 5 laps.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    if (race.bestLap > 0 && (best === 0 || race.bestLap < best)) {
      best = race.bestLap;
      saveBest(best);
    }
    announce(`Race over. Best lap ${race.bestLap.toFixed(3)} seconds.`);
  }

  function handleClicks() {
    const click = input.takeClick();
    if (!click) return;
    if (screen === SCREEN_TITLE) {
      const hit = titleHit(click.x, click.y);
      if (hit === 'start') startRace();
      else if (typeof hit === 'number') choice = hit;
    } else if (screen === SCREEN_OVER) {
      const hit = titleHit(click.x, click.y);
      if (hit === 'start') startRace();
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startRace();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepRace(race, STEP, input.drive());
        accumulator -= STEP;
        if (race.phase === RACE_FINISHED) {
          endRace();
          break;
        }
      }
    } else if (screen === SCREEN_TITLE) {
      // The grid sits still behind the title; the countdown runs on start.
      while (accumulator >= STEP) {
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen, choice, best);
    // Expose the live state for play-testing: laps, speed, position and a
    // steering hint (what the rival AI would do) so a test driver can steer.
    window.__race = {
      lap: race.currentLap,
      speed: Math.round(Math.abs(race.player.speed) * 0.42),
      position: race.positions[0],
      phase: race.phase,
      raceTime: race.raceTime,
      bestLap: race.bestLap,
      steerHint: aiDrive(race.player, race.cars, STEP).steer,
      offTrack: race.player.offTrack,
    };
  }

  announce('Tanjung Senja Grand Prix. Press Space or click Start to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
