// Ember Cup — tuning, teams and pitch geometry. One place for every number the
// rest of the game reads, so a balance change never means hunting through files.

export const VIEW = { width: 960, height: 660 };

// Pitch rectangle inside the canvas. The crowd bands sit above and below it,
// the scoreboard bar sits at the very top.
export const PITCH = {
  x: 40,
  y: 92,
  width: 880,
  height: 452,
  stripeWidth: 55,
  goalDepth: 30,
  goalMouth: 132,
};

// A real match minute lasts this many real seconds: a full 90-minute match
// plays in 150 seconds of real time (two 75-second halves).
export const MATCH = {
  halfSeconds: 75,
  matchMinutes: 90,
  goalCelebrationSeconds: 2.6,
  kickoffCountdownSeconds: 1.2,
};

export const BALL = {
  radius: 7,
  friction: 0.4, // per-second exponential damping of ball speed
  maxSpeed: 620,
  shotSpeed: 560,
  passSpeed: 380,
  chipHeight: 26, // how high a shot can rise (visual z, in pixels)
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 165,
  sprintSpeed: 245,
  accel: 1400,
  friction: 5.5,
  staminaMax: 100,
  staminaSprintDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  staminaShotFloor: 22, // below this, shots lose power
  dribbleDistance: 26, // ball stays this far ahead of its carrier
  tackleDistance: 22,
  tackleCooldown: 0.9,
};

// Original teams: the Ember Foxes (home, attacking right) and the Harbor
// Herons (away, attacking left). Five players a side: keeper, two defenders,
// a midfielder and a forward.
export const TEAMS = {
  home: {
    id: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#ff7a1a',
    shirtDark: '#c85a08',
    trim: '#ffe1b0',
    attackDirection: 1, // attacks the right-hand goal
    formation: [
      { role: 'GK', x: 0.06, y: 0.5 },
      { role: 'DF', x: 0.24, y: 0.28 },
      { role: 'DF', x: 0.24, y: 0.72 },
      { role: 'MF', x: 0.46, y: 0.5 },
      { role: 'FW', x: 0.68, y: 0.5 },
    ],
  },
  away: {
    id: 'away',
    name: 'Harbor Herons',
    short: 'HER',
    shirt: '#17b8a6',
    shirtDark: '#0d7d71',
    trim: '#d2f7f0',
    attackDirection: -1, // attacks the left-hand goal
    formation: [
      { role: 'GK', x: 0.94, y: 0.5 },
      { role: 'DF', x: 0.76, y: 0.28 },
      { role: 'DF', x: 0.76, y: 0.72 },
      { role: 'MF', x: 0.54, y: 0.5 },
      { role: 'FW', x: 0.32, y: 0.5 },
    ],
  },
};

export const PLAYER_NAMES = {
  home: ['Ash', 'Bram', 'Cinder', 'Flint', 'Rowan'],
  away: ['Marlow', 'Tide', 'Reed', 'Sable', 'Wren'],
};

export const AI = {
  pressDistance: 240, // nearest outfield opponent presses inside this range
  supportOffset: 70, // how far teammates spread from their formation spot
  shootDistance: 300, // AI shoots inside this range of the goal
  shootChancePerSecond: 0.9,
  passChancePerSecond: 0.55,
  keeperRushDistance: 110, // keeper leaves the line inside this range
  looseBallChase: 0.85, // chance the nearest player chases a loose ball
};

export const CROWD = {
  rows: 2,
  dotGap: 13,
  excitementDecay: 0.55, // per second after a goal
};
