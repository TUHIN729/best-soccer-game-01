// Ember Cup — the ball and the players as moving bodies: friction, dribble,
// tackles, shots, passes, posts and the goal line. No rendering here, only
// numbers, so the match logic can trust the same physics every frame.

import { BALL, PITCH, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the pitch: a shot rises, then falls
    vz: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null,
    spin: 0,
  };
}

export function makePlayer(team, index, role, homeX, homeY) {
  return {
    team,
    index,
    role,
    name: '',
    number: index + 1,
    x: homeX,
    y: homeY,
    homeX,
    homeY,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    tackleTimer: 0,
    hasBall: false,
    aiTarget: null,
  };
}

function keepPlayerOnPitch(p) {
  const r = PLAYER.radius;
  p.x = clamp(p.x, PITCH.x + r * 0.4, PITCH.x + PITCH.width - r * 0.4);
  p.y = clamp(p.y, PITCH.y + r * 0.4, PITCH.y + PITCH.height - r * 0.4);
}

export function stepPlayer(p, move, sprint, dt) {
  const tired = p.stamina < PLAYER.staminaShotFloor;
  const topSpeed = sprint && p.stamina > 1
    ? PLAYER.sprintSpeed * (tired ? 0.82 : 1)
    : PLAYER.walkSpeed * (tired ? 0.86 : 1);
  p.vx += move.x * PLAYER.accel * dt;
  p.vy += move.y * PLAYER.accel * dt;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > topSpeed) {
    p.vx = (p.vx / speed) * topSpeed;
    p.vy = (p.vy / speed) * topSpeed;
  }
  const damp = Math.exp(-PLAYER.friction * dt);
  if (move.x === 0 && move.y === 0) {
    p.vx *= damp;
    p.vy *= damp;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  keepPlayerOnPitch(p);
  if (speed > 12) p.facing = Math.atan2(p.vy, p.vx);

  if (sprint && speed > 40 && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaSprintDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
}

/** Push two overlapping players apart so they never stand inside each other. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        keepPlayerOnPitch(a);
        keepPlayerOnPitch(b);
      }
    }
  }
}

/**
 * Move a loose ball one step. Returns 'home' or 'away' when it crosses a goal
 * line inside the mouth, 'post' when it hits a post, or null.
 */
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 90 * dt; // gravity pulls a rising shot back down
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const r = BALL.radius;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const mouthTop = top + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = mouthTop + PITCH.goalMouth;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;

  // Goals: the ball crossing the line inside the mouth scores. Home attacks
  // the right-hand goal, away the left-hand one.
  if (inMouth && ball.x < left - 2) return 'away';
  if (inMouth && ball.x > right + 2) return 'home';
  // Inside the mouth the ball may run into the net instead of bouncing out.
  if (inMouth && ball.x - r < left) ball.x = Math.max(ball.x, left - PITCH.goalDepth + r);
  if (inMouth && ball.x + r > right) ball.x = Math.min(ball.x, right + PITCH.goalDepth - r);
  if (inMouth && (ball.x - r < left || ball.x + r > right)) {
    ball.vx *= 0.55;
    ball.vy *= 0.55;
  }

  // Posts: the two ends of each mouth bounce the ball back.
  for (const py of [mouthTop, mouthBottom]) {
    for (const px of [left, right]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < r + 4 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.82;
          ball.vy *= 0.82;
          return 'post';
        }
      }
    }
  }

  // Touchlines and the goal line outside the mouth: bounce back in.
  if (ball.x - r < left && !(ball.y > mouthTop && ball.y < mouthBottom)) {
    ball.x = left + r;
    ball.vx = Math.abs(ball.vx) * 0.7;
  }
  if (ball.x + r > right && !(ball.y > mouthTop && ball.y < mouthBottom)) {
    ball.x = right - r;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }
  if (ball.y - r < top) {
    ball.y = top + r;
    ball.vy = Math.abs(ball.vy) * 0.7;
  }
  if (ball.y + r > bottom) {
    ball.y = bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }
  return null;
}

/**
 * A player standing on a loose ball takes it: the ball rides just ahead of
 * them until they pass, shoot, or lose it. A keeper may pick up a slow ball
 * inside their own box; outfield players dribble.
 */
export function tryTakeBall(ball, player) {
  if (ball.owner || ball.z > 14) return false;
  // A ball struck hard flies too fast to trap: it can only be stopped by a
  // player it nearly touches, so a well-placed shot beats a keeper who is
  // not exactly on its line. A slower ball is trapped at the usual reach.
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = speed > 400 ? PLAYER.radius + 2 : PLAYER.radius + BALL.radius + 6;
  if (distance(ball, player) < reach) {
    ball.owner = player;
    ball.lastTouch = player;
    player.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    return true;
  }
  return false;
}

/** A defender close to the carrier, with their tackle ready, wins the ball. */
export function tryTackle(ball, defender, carrier) {
  if (!carrier || !ball.owner || ball.owner !== carrier) return false;
  if (defender.tackleTimer > 0) return false;
  if (distance(defender, carrier) > PLAYER.tackleDistance + 4) return false;
  defender.tackleTimer = PLAYER.tackleCooldown;
  ball.owner = defender;
  ball.lastTouch = defender;
  carrier.hasBall = false;
  defender.hasBall = true;
  return true;
}

/** Keep a dribbled ball glued just ahead of its carrier. */
export function carryBall(ball, carrier, dt) {
  const ahead = PLAYER.dribbleDistance;
  const tx = carrier.x + Math.cos(carrier.facing) * ahead;
  const ty = carrier.y + Math.sin(carrier.facing) * ahead;
  ball.x += (tx - ball.x) * Math.min(1, 18 * dt);
  ball.y += (ty - ball.y) * Math.min(1, 18 * dt);
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
}

/** Shoot toward a point: power falls when the shooter's stamina is low. */
export function shootBall(ball, shooter, targetX, targetY, chip = false) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const tired = shooter.stamina < PLAYER.staminaShotFloor;
  const power = BALL.shotSpeed * (tired ? 0.78 : 1);
  ball.owner = null;
  shooter.hasBall = false;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  if (chip) {
    ball.vz = 34;
    ball.z = 2;
  }
  ball.lastTouch = shooter;
}

/** Pass to a teammate: the ball leads them so it arrives at their feet. */
export function passBall(ball, passer, receiver) {
  const lead = 0.25;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  passer.hasBall = false;
  ball.vx = (dx / d) * BALL.passSpeed;
  ball.vy = (dy / d) * BALL.passSpeed;
  ball.lastTouch = passer;
}
