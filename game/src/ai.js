// Ember Cup — the brains of the nine players the human does not control:
// pressing, marking, supporting runs, keeper positioning and when to shoot or
// pass. Each AI player gets a movement target and, with the ball, a decision.

import { AI, PITCH } from './config.js';
import { clamp, distance, passBall, shootBall } from './physics.js';

function goalCentre(teamId) {
  // The goal the team attacks: home attacks right, away attacks left.
  const x = teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

function moveToward(player, tx, ty, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0, sprint: false };
  const sprint = d > 120;
  return { x: (dx / d) * speedScale, y: (dy / d) * speedScale, sprint };
}

/** Where a player stands when their team does not have the ball. homeX/homeY
 * are already absolute pitch coordinates, so the spot leans from them. */
function formationSpot(player, ball) {
  const fx = player.homeX;
  const fy = player.homeY;
  // The whole shape leans toward the ball, so the team stays compact.
  const leanX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
  const leanY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
  return { x: fx + leanX, y: fy + leanY };
}

function nearestTeammate(player, players, skipSelf = true) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== player.team) continue;
    if (skipSelf && p === player) continue;
    const d = distance(p, player);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestOpponent(player, players) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = distance(p, player);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The goal a team defends: home defends the left, away the right. */
function ownGoalCentre(teamId) {
  const x = teamId === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** The keeper's spot: on the line, shading toward the ball, rushing out late. */
function keeperMove(player, ball) {
  const own = ownGoalCentre(player.team);
  const lineX = own.x + (player.team === 'home' ? 14 : -14);
  const shadeY = clamp(
    PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.35,
    PITCH.y + 60,
    PITCH.y + PITCH.height - 60,
  );
  const d = distance(ball, player);
  // A keeper charges a loose ball only while it is slow enough to gather.
  // A struck shot is met on the line instead, shaded toward its line — a
  // well-placed shot beats a keeper who has to stay home.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && d < AI.keeperRushDistance && ballSpeed < 300) {
    return moveToward(player, ball.x, ball.y);
  }
  if (ball.owner && ball.owner.team !== player.team && d < AI.keeperRushDistance * 0.8 && ballSpeed < 300) {
    return moveToward(player, ball.x, ball.y);
  }
  return moveToward(player, lineX, shadeY);
}

/**
 * Decide one AI player's movement and ball action for this frame.
 * Returns { move: {x, y}, sprint } and may pass or shoot through `act`.
 */
export function aiDecide(player, ball, players, dt, act) {
  const carrier = ball.owner;
  const myTeamHasBall = carrier && carrier.team === player.team;
  const goal = goalCentre(player.team);

  if (player.role === 'GK') {
    return keeperMove(player, ball);
  }

  // With the ball: shape a move — shoot close in, pass under pressure,
  // otherwise dribble toward the goal with a lane open.
  if (carrier === player) {
    const goalDist = distance(player, goal);
    const pressure = nearestOpponent(player, players);
    const pressured = pressure && distance(pressure, player) < 46;
    if (goalDist < AI.shootDistance && Math.random() < AI.shootChancePerSecond * dt) {
      const aimY = goal.y + (Math.random() - 0.5) * (PITCH.goalMouth * 0.55);
      shootBall(ball, player, goal.x, aimY, Math.random() < 0.35);
      act.shots++;
      act.onTarget++;
      return { x: 0, y: 0, sprint: false };
    }
    if (pressured && Math.random() < AI.passChancePerSecond * dt * 2) {
      const mate = bestPassTarget(player, players, goal);
      if (mate) {
        passBall(ball, player, mate);
        act.passes++;
        return { x: 0, y: 0, sprint: false };
      }
    }
    if (Math.random() < AI.passChancePerSecond * dt * 0.4) {
      const mate = bestPassTarget(player, players, goal);
      if (mate && Math.random() < 0.6) {
        passBall(ball, player, mate);
        act.passes++;
        return { x: 0, y: 0, sprint: false };
      }
    }
    // Dribble: toward the goal, steering around the nearest defender.
    let tx = goal.x;
    let ty = goal.y + (Math.random() - 0.5) * 60;
    if (pressure) {
      const away = Math.atan2(player.y - pressure.y, player.x - pressure.x);
      tx = player.x + Math.cos(away) * 60 + (goal.x - player.x) * 0.3;
      ty = player.y + Math.sin(away) * 60;
    }
    return moveToward(player, tx, ty);
  }

  // Loose ball: the nearest outfield player on each side chases it.
  if (!carrier) {
    const chaser = nearestOutfieldToBall(player.team, players, ball);
    if (chaser === player && Math.random() < AI.looseBallChase) {
      return moveToward(player, ball.x, ball.y);
    }
    const spot = formationSpot(player, ball);
    return moveToward(player, spot.x, spot.y, 0.7);
  }

  // Opponents have the ball: the nearest presses, the rest fall back to
  // their own formation spots, pulled toward the ball so the team stays
  // compact without every player converging on one point.
  if (!myTeamHasBall) {
    const presser = nearestOutfieldToBall(player.team, players, carrier);
    if (presser === player) {
      const d = distance(player, carrier);
      return moveToward(player, carrier.x, carrier.y, d < AI.pressDistance ? 1 : 0.8);
    }
    const spot = formationSpot(player, carrier);
    return moveToward(player, spot.x, spot.y, 0.85);
  }

  // Our team has the ball: make a supporting run — spread wide, offer a lane.
  const spot = formationSpot(player, ball);
  const spread = player.index % 2 === 0 ? -AI.supportOffset : AI.supportOffset;
  const attackLean = (goal.x - (PITCH.x + PITCH.width / 2)) * 0.18;
  return moveToward(player, spot.x + attackLean, spot.y + spread * 0.4, 0.8);
}

function nearestOutfieldToBall(teamId, players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== teamId || p.role === 'GK') continue;
    const d = distance(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pick the teammate in the most space, preferring one up the pitch. */
function bestPassTarget(player, players, goal) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
    const forward = (mate.x - player.x) * (goal.x > player.x ? 1 : -1);
    const nearestFoe = nearestOpponent(mate, players);
    const space = nearestFoe ? distance(nearestFoe, mate) : 200;
    const score = forward * 0.6 + space * 1.4 - distance(mate, player) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
