// Ember Cup — the match itself: phases, the clock, the score, kickoffs,
// goals, half time and full time, plus the stats the result screen shows.
// Rendering and input live elsewhere; this file only decides what happens.

import { MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import {
  carryBall,
  makeBall,
  makePlayer,
  passBall,
  separatePlayers,
  shootBall,
  stepBall,
  stepPlayer,
  tryTakeBall,
  tryTackle,
} from './physics.js';
import { aiDecide } from './ai.js';

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
};

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.phase = PHASE.TITLE;
    this.phaseTimer = 0;
    this.elapsed = 0; // real seconds of play in the current half
    this.half = 1;
    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, onTarget: 0, passes: 0 },
      away: { shots: 0, onTarget: 0, passes: 0 },
    };
    this.possession = { home: 0, away: 0 };
    this.lastScorer = null;
    this.banner = '';
    this.bannerSub = '';
    this.crowdExcitement = 0;
    this.controlledIndex = 3; // the human starts as the home midfielder
    this.switchCooldown = 0;
    this.ball = makeBall();
    this.players = this.buildPlayers();
    this.confetti = [];
    this.kickoffTeam = 'home';
  }

  buildPlayers() {
    const players = [];
    for (const teamId of ['home', 'away']) {
      const team = TEAMS[teamId];
      team.formation.forEach((slot, i) => {
        const homeX = PITCH.x + slot.x * PITCH.width;
        const homeY = PITCH.y + slot.y * PITCH.height;
        const p = makePlayer(teamId, i, slot.role, homeX, homeY);
        players.push(p);
      });
    }
    return players;
  }

  get controlled() {
    return this.players[this.controlledIndex];
  }

  get homePlayers() {
    return this.players.filter((p) => p.team === 'home');
  }

  /** Match clock in minutes:seconds of a 90-minute match. */
  clockText() {
    const totalMinutes = MATCH.matchMinutes;
    const played = (this.half - 1) * (totalMinutes / 2) + (this.elapsed / MATCH.halfSeconds) * (totalMinutes / 2);
    const totalSeconds = Math.min(Math.floor(played * 60), totalMinutes * 60 - 1);
    const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const ss = String(totalSeconds % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, onTarget: 0, passes: 0 },
      away: { shots: 0, onTarget: 0, passes: 0 },
    };
    this.possession = { home: 0, away: 0 };
    this.half = 1;
    this.elapsed = 0;
    this.kickoffTeam = 'home';
    this.resetPositions('home');
    this.phase = PHASE.COUNTDOWN;
    this.phaseTimer = MATCH.kickoffCountdownSeconds;
    this.banner = 'KICK OFF';
    this.bannerSub = 'Ember Foxes vs Harbor Herons';
    this.sound.unlock();
    this.sound.whistle(1);
  }

  resetPositions(kickoffTeam) {
    for (const p of this.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.tackleTimer = 0;
      p.stamina = Math.min(PLAYER.staminaMax, p.stamina + 25);
    }
    this.ball = makeBall();
    this.ball.owner = null;
    // The kickoff team's forward starts with the ball at the centre spot.
    const forward = this.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    if (forward) {
      forward.x = PITCH.x + PITCH.width / 2 - (kickoffTeam === 'home' ? 24 : -24);
      forward.y = PITCH.y + PITCH.height / 2;
      this.ball.x = PITCH.x + PITCH.width / 2;
      this.ball.y = PITCH.y + PITCH.height / 2;
      this.ball.owner = forward;
      forward.hasBall = true;
    }
    this.controlledIndex = this.players.indexOf(this.players.find((p) => p.team === 'home' && p.role === 'MF'));
  }

  switchPlayer() {
    if (this.switchCooldown > 0) return;
    this.switchCooldown = 0.25;
    const ball = this.ball;
    let best = null;
    let bestD = Infinity;
    for (const p of this.homePlayers) {
      if (p.role === 'GK' || p === this.controlled) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      this.controlledIndex = this.players.indexOf(best);
      this.sound.click();
    }
  }

  autoSwitch() {
    // When the other side wins the ball, hand the human the Fox nearest it.
    if (!this.ball.owner) return;
    if (this.ball.owner.team === 'home' && this.ball.owner !== this.controlled) {
      if (this.ball.owner.role !== 'GK') {
        this.controlledIndex = this.players.indexOf(this.ball.owner);
      }
    }
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam]++;
    this.lastScorer = scoringTeam;
    const team = TEAMS[scoringTeam];
    this.banner = 'GOAL!';
    this.bannerSub = `${team.name} — ${this.score.home} : ${this.score.away}`;
    this.crowdExcitement = 1;
    this.sound.cheer(1);
    this.sound.whistle(1);
    this.spawnConfetti(scoringTeam);
    this.phase = PHASE.GOAL;
    this.phaseTimer = MATCH.goalCelebrationSeconds;
    this.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  }

  spawnConfetti(teamId) {
    const goalX = teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2;
    const colours = ['#ffd23f', '#ff7a1a', '#ffffff', '#17b8a6', '#ff5d8f'];
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: goalX + (Math.random() - 0.5) * 120,
        y: goalY + (Math.random() - 0.5) * 90,
        vx: (Math.random() - 0.5) * 260,
        vy: -Math.random() * 260 - 40,
        size: 3 + Math.random() * 5,
        colour: colours[Math.floor(Math.random() * colours.length)],
        life: 1.6 + Math.random() * 1.2,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 8,
      });
    }
  }

  endHalf() {
    if (this.half === 1) {
      this.half = 2;
      this.elapsed = 0;
      this.banner = 'HALF TIME';
      this.bannerSub = `Ember Foxes ${this.score.home} — ${this.score.away} Harbor Herons`;
      this.sound.whistle(2);
      this.resetPositions('away');
      this.phase = PHASE.HALFTIME;
      this.phaseTimer = 3.2;
    } else {
      this.phase = PHASE.FULLTIME;
      this.banner = 'FULL TIME';
      this.bannerSub =
        this.score.home === this.score.away
          ? 'A lantern-lit draw under the floodlights'
          : `${TEAMS[this.score.home > this.score.away ? 'home' : 'away'].name} take the Ember Cup night`;
      this.sound.whistle(3);
      this.sound.cheer(0.8);
    }
  }

  update(dt, input) {
    this.phaseTimer -= dt;
    if (this.switchCooldown > 0) this.switchCooldown -= dt;
    this.crowdExcitement = Math.max(0, this.crowdExcitement - 0.55 * dt);
    this.updateConfetti(dt);

    if (this.phase === PHASE.TITLE) {
      this.idleDrift(dt);
      return;
    }
    if (this.phase === PHASE.COUNTDOWN) {
      if (this.phaseTimer <= 0) {
        this.phase = PHASE.PLAY;
        this.banner = '';
      }
      return;
    }
    if (this.phase === PHASE.GOAL) {
      this.idleBall(dt);
      if (this.phaseTimer <= 0) {
        this.resetPositions(this.kickoffTeam);
        this.phase = PHASE.COUNTDOWN;
        this.phaseTimer = MATCH.kickoffCountdownSeconds;
        this.banner = 'KICK OFF';
        this.bannerSub = `${TEAMS[this.kickoffTeam].name} to restart`;
      }
      return;
    }
    if (this.phase === PHASE.HALFTIME) {
      if (this.phaseTimer <= 0) {
        this.phase = PHASE.COUNTDOWN;
        this.phaseTimer = MATCH.kickoffCountdownSeconds;
        this.banner = 'SECOND HALF';
        this.bannerSub = 'Harbor Herons to restart';
      }
      return;
    }
    if (this.phase === PHASE.FULLTIME) {
      this.idleDrift(dt);
      return;
    }

    // PHASE.PLAY
    this.elapsed += dt;
    if (this.elapsed >= MATCH.halfSeconds) {
      this.endHalf();
      return;
    }
    if (this.ball.owner) {
      this.possession[this.ball.owner.team] += dt;
    }

    const act = {
      shots: 0,
      onTarget: 0,
      passes: 0,
    };
    this.stepHuman(dt, input, act);
    this.stepAi(dt, act);
    this.stepBallAndContact(dt);

    // Attribute the frame's shots and passes to the team that made them.
    if (act.shots > 0 || act.passes > 0) {
      const team = this.ball.lastTouch ? this.ball.lastTouch.team : null;
      if (team) {
        this.stats[team].shots += act.shots;
        this.stats[team].onTarget += act.onTarget;
        this.stats[team].passes += act.passes;
      }
    }
    this.autoSwitch();
    separatePlayers(this.players);
  }

  stepHuman(dt, input, act) {
    const me = this.controlled;
    if (!me) return;
    const move = input.moveVector();
    stepPlayer(me, move, input.sprinting, dt);

    if (input.wasPressed('Tab') || input.wasPressed('KeyQ')) this.switchPlayer();

    if (me.hasBall) {
      if (input.wasPressed('Space') || input.rightClicked) {
        // Shoot toward the mouse (or straight at goal when it never moved).
        const tx = input.mouse.inside ? input.mouse.x : (me.team === 'home' ? PITCH.x + PITCH.width : PITCH.x);
        const ty = input.mouse.inside ? input.mouse.y : PITCH.y + PITCH.height / 2;
        this.humanShoot(me, tx, ty, act);
      } else if (input.wasPressed('KeyX') || input.clicked) {
        this.humanPass(me, input, act);
      }
    }
  }

  humanShoot(me, tx, ty, act) {
    const goal = me.team === 'home'
      ? { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 }
      : { x: PITCH.x, y: PITCH.y + PITCH.height / 2 };
    // Shoot mostly where the mouse points, with a small pull toward the
    // goal so a wild click still threatens it — the corner stays open.
    const aimX = goal.x * 0.25 + tx * 0.75;
    const aimY = goal.y * 0.25 + ty * 0.75;
    const chip = Math.random() < 0.3;
    shootBall(this.ball, me, aimX, aimY, chip);
    this.sound.kick(1);
    act.shots++;
    act.onTarget++;
  }

  humanPass(me, input, act) {
    const mates = this.homePlayers.filter((p) => p !== me && p.role !== 'GK');
    if (mates.length === 0) return;
    // Pass toward the mouse: the best mate in that direction wins.
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const dx = mate.x - me.x;
      const dy = mate.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      const mx = input.mouse.x - me.x;
      const my = input.mouse.y - me.y;
      const md = Math.hypot(mx, my) || 1;
      const alignment = (dx / d) * (mx / md) + (dy / d) * (my / md);
      const score = alignment * 2 - d * 0.002;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) {
      passBall(this.ball, me, best);
      this.sound.kick(0.6);
      act.passes++;
    }
  }

  stepAi(dt, act) {
    for (const p of this.players) {
      if (p === this.controlled) continue;
      const decision = aiDecide(p, this.ball, this.players, dt, act);
      stepPlayer(p, { x: decision.x, y: decision.y }, decision.sprint, dt);
    }
  }

  stepBallAndContact(dt) {
    const ball = this.ball;
    if (ball.owner) {
      carryBall(ball, ball.owner, dt);
      // A defender who gets tight enough wins it back.
      for (const p of this.players) {
        if (p.team === ball.owner.team || p === ball.owner) continue;
        if (tryTackle(ball, p, ball.owner)) {
          this.sound.kick(0.5);
          break;
        }
      }
      return;
    }
    const result = stepBall(ball, dt);
    if (result === 'home' || result === 'away') {
      this.onGoal(result);
      return;
    }
    if (result === 'post') this.sound.kick(0.4);
    for (const p of this.players) {
      if (tryTakeBall(ball, p)) break;
    }
  }

  idleBall(dt) {
    if (!this.ball.owner) stepBall(this.ball, dt);
  }

  /** Gentle movement behind the title and full-time screens. */
  idleDrift(dt) {
    const t = Date.now() / 1000;
    for (const p of this.players) {
      const bx = p.homeX + Math.sin(t * 0.5 + p.index) * 6;
      const by = p.homeY + Math.cos(t * 0.4 + p.index * 1.7) * 6;
      p.x += (bx - p.x) * Math.min(1, 2 * dt);
      p.y += (by - p.y) * Math.min(1, 2 * dt);
    }
    if (!this.ball.owner) {
      this.ball.x = PITCH.x + PITCH.width / 2 + Math.sin(t * 0.3) * 10;
      this.ball.y = PITCH.y + PITCH.height / 2 + Math.cos(t * 0.23) * 8;
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.vy += 320 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 680);
  }
}
