// Ember Cup — the entry point: wires the canvas, the input, the sound and the
// match together and runs the fixed-step loop. The only file index.html loads.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { Match, PHASE } from './match.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input(canvas);
const sound = new SoundEngine();
const match = new Match(sound);
const renderer = new Renderer(canvas);

let paused = false;
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;

  // Global keys, handled here so the match never sees them twice.
  if (input.wasPressed('Enter')) {
    sound.unlock();
    if (match.phase === PHASE.TITLE) match.startMatch();
    else if (match.phase === PHASE.FULLTIME) match.startMatch();
  }
  if (input.wasPressed('KeyR') && match.phase === PHASE.FULLTIME) {
    sound.unlock();
    match.startMatch();
  }
  if (input.wasPressed('KeyP') && match.phase === PHASE.PLAY) {
    paused = !paused;
    sound.click();
  }
  if (input.wasPressed('KeyM')) {
    sound.enabled = !sound.enabled;
  }
  if (input.clicked) sound.unlock();

  if (!paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      match.update(STEP, input);
      accumulator -= STEP;
    }
  }
  renderer.draw(match, now / 1000);
  input.consume();
  requestAnimationFrame(frame);
}

// A small hook for the maker's own screenshots: it stages real game states
// (a goal, full time) so the screenshots show the game itself at its best.
window.__emberCup = {
  match,
  start() {
    match.startMatch();
  },
  goal(team = 'home') {
    if (match.phase === PHASE.PLAY) match.onGoal(team);
  },
  fullTime() {
    match.score = { home: 2, away: 1 };
    match.stats.home.shots = 9;
    match.stats.away.shots = 6;
    match.stats.home.onTarget = 5;
    match.stats.away.onTarget = 3;
    match.stats.home.passes = 41;
    match.stats.away.passes = 34;
    match.possession = { home: 58, away: 42 };
    match.elapsed = 0;
    match.half = 2;
    match.endHalf();
  },
};

requestAnimationFrame(frame);
