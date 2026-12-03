// Tanjung Senja Grand Prix — every tuning number, colour and car in one place.
// The circuit is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate.
export const STEP = 1 / 60;

// A race is 5 laps around the cliff circuit, 4 cars on the grid.
export const TOTAL_LAPS = 5;
export const CAR_COUNT = 4;

// The circuit's centreline, as control points the track sampler smooths into a
// closed loop. Start/finish sits on the long straight along the bottom, the top
// of the loop runs along the sea cliff, and the left side threads an S-bend.
export const TRACK_POINTS = [
  [640, 612], [880, 612], [1064, 576], [1148, 472], [1128, 330],
  [1012, 214], [826, 168], [648, 196], [486, 152], [304, 186],
  [184, 286], [152, 424], [224, 540], [392, 596],
];
export const ROAD_HALF = 46;
export const CHECKPOINTS = 8;

// How far a car may stray from the centreline before it is off the road.
export const OFFTRACK_MARGIN = 10;

// Displayed speed: world pixels per second times this reads as km/h.
export const KMH = 0.42;

export const PLAYER_CAR = {
  name: 'Senja GT',
  body: '#17c3b2',
  dark: '#0d7d72',
  nose: '#e8f6f3',
  topSpeed: 540,
  accel: 430,
  brake: 760,
  grip: 3.1,
  width: 34,
  length: 54,
};

export const RIVALS = [
  {
    name: 'Merapi S',
    body: '#ff7a1a',
    dark: '#b34d05',
    nose: '#fff3e6',
    topSpeed: 552,
    accel: 415,
    brake: 720,
    grip: 2.9,
    width: 34,
    length: 54,
    offset: -20,
  },
  {
    name: 'Anggrek R',
    body: '#9b5de5',
    dark: '#5f2ea6',
    nose: '#f3eaff',
    topSpeed: 528,
    accel: 460,
    brake: 800,
    grip: 3.3,
    width: 32,
    length: 52,
    offset: 18,
  },
  {
    name: 'Bajaj X',
    body: '#ffd60a',
    dark: '#a88700',
    nose: '#fffbe6',
    topSpeed: 516,
    accel: 480,
    brake: 780,
    grip: 3.0,
    width: 36,
    length: 58,
    offset: 0,
  },
];

export const PALETTE = {
  grass: '#3f7d44',
  grassLight: '#4c8f4f',
  sand: '#e8d29a',
  sea: '#1d6f8e',
  seaDeep: '#155a75',
  cliff: '#8a6f52',
  asphalt: '#3a3f46',
  asphaltEdge: '#f2f2f2',
  curbRed: '#d43d2a',
  curbWhite: '#f5f0e6',
  line: '#ffd60a',
  panel: '#101820',
  panelEdge: '#2c3e50',
  text: '#f4f7f5',
  muted: '#9fb3ad',
  gold: '#ffd60a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'tanjung-senja.best-lap';
