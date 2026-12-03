// Everything the eye sees: the cliff coast, the circuit, the cars, the dust,
// and the race interface — lap counter, speed readout, position, times and the
// minimap — kept off the road so the track stays readable at a glance.
import { FIELD, FONT, PALETTE, TOTAL_LAPS } from './config.js';
import { CHECKPOINT_INDICES, TRACK_COUNT, TRACK_SAMPLES } from './track.js';
import { speedKmh } from './car.js';
import { formatTime, playerPosition, RACE_COUNTDOWN, RACE_FINISHED } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The title screen's car-choice buttons, in canvas pixels. */
const CAR_BUTTONS = [
  { x: 350, y: 560, w: 180, h: 64 },
  { x: 550, y: 560, w: 180, h: 64 },
  { x: 750, y: 560, w: 180, h: 64 },
];
const START_BUTTON = { x: 490, y: 646, w: 300, h: 54 };

/** Which title button, if any, holds the point (x, y). Returns 'start', 0..2 or null. */
export function titleHit(x, y) {
  if (x >= START_BUTTON.x && x <= START_BUTTON.x + START_BUTTON.w
    && y >= START_BUTTON.y && y <= START_BUTTON.y + START_BUTTON.h) return 'start';
  for (let i = 0; i < CAR_BUTTONS.length; i += 1) {
    const b = CAR_BUTTONS[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A fixed backing store: 1280 wide, 800 tall, so the 1280x720 field is drawn
  // 1:1 with a small letterbox and clicks map to canvas pixels exactly.
  canvas.width = FIELD.width;
  canvas.height = 800;
  const trees = scatterTrees();
  const scale = { x: 1, y: 1 };
  let view = { w: FIELD.width, h: FIELD.height };

  /** Trees and bushes that never sit on the road, placed once per load. */
  function scatterTrees() {
    const placed = [];
    let seed = 20261202;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let tries = 0;
    while (placed.length < 46 && tries < 900) {
      tries += 1;
      const x = 30 + rand() * (FIELD.width - 60);
      const y = 30 + rand() * (FIELD.height - 60);
      let near = Infinity;
      for (const s of TRACK_SAMPLES) {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < near) near = d;
      }
      if (near > 78) placed.push({ x, y, r: 9 + rand() * 9, palm: rand() > 0.5 });
    }
    return placed;
  }

  function fit() {
    const w = canvas.width;
    const h = canvas.height;
    const s = Math.min(w / FIELD.width, h / FIELD.height);
    scale.x = s;
    scale.y = s;
    view = { w: FIELD.width * s, h: FIELD.height * s };
    ctx.setTransform(s, 0, 0, s, (w - view.w) / 2, (h - view.h) / 2);
  }

  function drawCoast() {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The sea along the top edge, with a sandy beach and a cliff band.
    ctx.fillStyle = PALETTE.seaDeep;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.sea;
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, 52, FIELD.width, 14);
    ctx.fillStyle = PALETTE.cliff;
    ctx.fillRect(0, 66, FIELD.width, 8);
    // Sunlit grass patches inside the loop.
    ctx.fillStyle = PALETTE.grassLight;
    ctx.beginPath();
    ctx.ellipse(640, 400, 250, 120, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(320, 380, 90, 70, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Grandstand and pits beside the start straight.
    ctx.fillStyle = '#5b4a68';
    ctx.fillRect(470, 648, 340, 34);
    ctx.fillStyle = '#7d6b8f';
    for (let i = 0; i < 8; i += 1) ctx.fillRect(478 + i * 42, 652, 34, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('TANJUNG SENJA  •  GRANDSTAND', 478, 644);
    // Trees and palms.
    for (const t of trees) {
      ctx.fillStyle = '#2c5a2e';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.palm ? '#57a05a' : '#3c7a3f';
      ctx.beginPath();
      ctx.arc(t.x - 3, t.y - 3, t.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTrack() {
    // Asphalt ribbon with a pale edge, drawn as one path through the samples.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    TRACK_SAMPLES.forEach((s, i) => {
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = 100;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = 92;
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 26]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white curbs on the outside of the tightest corners.
    for (const cp of CHECKPOINT_INDICES) {
      const s = TRACK_SAMPLES[cp];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
        ctx.fillRect(-34 + i * 14, -54, 14, 10);
        ctx.fillRect(-34 + i * 14, 44, 14, 10);
      }
      ctx.restore();
    }
    // The checkered finish line across the start straight.
    const s0 = TRACK_SAMPLES[0];
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.angle + Math.PI / 2);
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 12; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(-48 + c * 8, -6 + r * 6, 8, 6);
      }
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', s0.x, s0.y + 74);
    ctx.textAlign = 'left';
  }

  function drawCar(car) {
    const { def } = car;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Soft shadow under the car.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 4, def.length / 2 + 3, def.width / 2 + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, nose, cockpit and wing — each car a different silhouette and colour.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-def.length / 2, -def.width / 2, def.length, def.width);
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.roundRect(-def.length / 2 + 2, -def.width / 2 + 2, def.length - 4, def.width - 4, 9);
    ctx.fill();
    ctx.fillStyle = def.nose;
    ctx.beginPath();
    ctx.moveTo(def.length / 2 - 4, -def.width / 2 + 6);
    ctx.lineTo(def.length / 2 + 2, 0);
    ctx.lineTo(def.length / 2 - 4, def.width / 2 - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#101820';
    ctx.beginPath();
    ctx.roundRect(-6, -def.width / 2 + 7, 16, def.width - 14, 5);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-def.length / 2 - 2, -def.width / 2 - 2, 7, def.width + 4);
    // Headlights.
    ctx.fillStyle = '#fff7c0';
    ctx.fillRect(def.length / 2 - 2, -def.width / 2 + 5, 3, 5);
    ctx.fillRect(def.length / 2 - 2, def.width / 2 - 10, 3, 5);
    ctx.restore();
    // Drift smoke reads without sound.
    if (car.drift > 0.3) {
      ctx.fillStyle = 'rgba(240,240,240,0.5)';
      ctx.beginPath();
      ctx.arc(car.x - Math.cos(car.angle) * 24, car.y - Math.sin(car.angle) * 24, 8 + car.drift * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(race) {
    for (const p of race.particles) {
      ctx.fillStyle = `rgba(214, 200, 160, ${0.55 * (p.life / p.max)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(16,24,32,0.86)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawHud(race, screen) {
    const raceTime = race.raceTime;
    // Top-left: lap counter and position.
    panel(14, 12, 250, 86);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('LAP', 28, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(`${Math.min(race.currentLap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 28, 68);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`P${playerPosition(race)}`, 196, 68);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('POS', 196, 34);
    // Top-centre: the race clock and the lap times.
    panel(500, 12, 280, 86);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('RACE TIME', 516, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(formatTime(raceTime), 516, 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`BEST ${formatTime(race.bestLap)}   LAST ${formatTime(race.lastLap)}`, 516, 88);
    // Top-right: the speed readout, big enough to read at a glance.
    panel(1016, 12, 250, 86);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('SPEED', 1030, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`${speedKmh(race.player)}`, 1030, 74);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('km/h', 1140, 74);
    if (race.player.offTrack) {
      ctx.fillStyle = '#ff9d5c';
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText('OFF TRACK!', 1030, 92);
    }
    // Lap message across the middle.
    if (race.messageTime > 0 && race.message) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(race.message, FIELD.width / 2, 150);
      ctx.textAlign = 'left';
    }
    // Countdown lights over the start straight.
    if (race.phase === RACE_COUNTDOWN) {
      const left = Math.max(0, Math.ceil(race.countdown));
      const text = race.countdown > 0.2 ? String(left) : 'GO!';
      ctx.fillStyle = 'rgba(16,24,32,0.78)';
      ctx.beginPath();
      ctx.arc(FIELD.width / 2, 330, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = race.countdown > 0.2 ? '#ff5a3c' : '#37d67a';
      ctx.font = `800 64px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(text, FIELD.width / 2, 352);
      ctx.textAlign = 'left';
    }
    drawMinimap(race);
    drawStandings(race);
  }

  function drawMinimap(race) {
    const x0 = 1092;
    const y0 = 540;
    const w = 174;
    const h = 100;
    panel(x0, y0, w, h);
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    TRACK_SAMPLES.forEach((s, i) => {
      const px = x0 + 8 + (s.x / FIELD.width) * (w - 16);
      const py = y0 + 8 + (s.y / FIELD.height) * (h - 16);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    race.cars.forEach((car, i) => {
      ctx.fillStyle = i === 0 ? '#ffffff' : car.def.body;
      ctx.beginPath();
      ctx.arc(x0 + 8 + (car.x / FIELD.width) * (w - 16), y0 + 8 + (car.y / FIELD.height) * (h - 16), i === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#101820';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('TRACK MAP', x0 + 8, y0 + h - 8);
  }

  function drawStandings(race) {
    const order = race.cars.map((car, i) => ({ car, pos: race.positions[i] }));
    order.sort((a, b) => a.pos - b.pos);
    panel(14, 540, 210, 100);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('STANDINGS', 28, 562);
    order.forEach((entry, row) => {
      const y = 584 + row * 18;
      ctx.fillStyle = entry.car.def.body;
      ctx.fillRect(28, y - 9, 12, 12);
      ctx.fillStyle = entry.car === race.player ? PALETTE.text : PALETTE.muted;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(`${entry.pos}  ${entry.car.def.name}`, 48, y + 2);
    });
  }

  function overlay(title, lines, button) {
    ctx.fillStyle = 'rgba(8,14,20,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, 220);
    ctx.font = `600 20px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
      ctx.fillText(line, FIELD.width / 2, 268 + i * 32);
    });
    if (button) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.roundRect(START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 12);
      ctx.fill();
      ctx.fillStyle = '#101820';
      ctx.font = `800 24px ${FONT}`;
      ctx.fillText(button, FIELD.width / 2, START_BUTTON.y + 35);
    }
    ctx.textAlign = 'left';
  }

  function drawTitle(race, choice) {
    const defs = [race.cars[0].def];
    const names = ['Senja GT — balanced, the all-rounder', 'Merapi S — fastest top speed', 'Anggrek R — sharpest brakes'];
    overlay('TANJUNG SENJA', ['GRAND PRIX  •  5 LAPS  •  4 CARS', 'Coastal cliff circuit — brake early, carry speed through the S-bend.'], 'START RACE');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CHOOSE YOUR CAR  —  click one, then START', FIELD.width / 2, 540);
    ctx.textAlign = 'left';
    CAR_BUTTONS.forEach((b, i) => {
      ctx.fillStyle = i === choice ? 'rgba(255,214,10,0.28)' : 'rgba(16,24,32,0.86)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.strokeStyle = i === choice ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = i === choice ? 3 : 1.5;
      ctx.stroke();
      ctx.fillStyle = ['#17c3b2', '#ff7a1a', '#9b5de5'][i];
      ctx.fillRect(b.x + 14, b.y + 22, 26, 18);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(names[i].split(' — ')[0], b.x + 50, b.y + 28);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText(names[i].split(' — ')[1], b.x + 50, b.y + 48);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Arrows / WASD to drive  •  Space handbrake  •  P pause  •  R restart', FIELD.width / 2, 726 - 12);
    ctx.textAlign = 'left';
    void defs;
  }

  return {
    /** Paint one frame: world, cars, interface and the screen over it. */
    draw(race, screen, choice, bestLap) {
      fit();
      drawCoast();
      drawTrack();
      drawParticles(race);
      // Rivals first, the player on top so it never hides behind the field.
      for (let i = race.cars.length - 1; i >= 1; i -= 1) drawCar(race.cars[i]);
      drawCar(race.player);
      if (screen === SCREEN_TITLE) drawTitle(race, choice);
      else drawHud(race, screen);
      if (screen === SCREEN_PAUSED) {
        overlay('PAUSED', ['Press P or click to keep racing.'], null);
      } else if (screen === SCREEN_OVER) {
        const pos = playerPosition(race);
        const won = pos === 1;
        overlay(won ? 'YOU WIN!' : 'RACE OVER', [
          `You finished P${pos} in ${formatTime(race.raceTime)}`,
          `Best lap ${formatTime(race.bestLap)}  •  Track best ${formatTime(bestLap)}`,
          'Press R or click START to race again.',
        ], 'RACE AGAIN');
      }
    },
  };
}
