// Ember Cup — everything the eye sees: the floodlit pitch, the crowd bands,
// the goals and nets, the players and the ball, the scoreboard, the banners
// and the confetti. It reads the match, it never changes it.

import { BALL, CROWD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { PHASE } from './match.js';

const STRIPES = ['#3f9e4d', '#379245'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowdDots = this.buildCrowd();
  }

  buildCrowd() {
    const dots = [];
    const palette = ['#ffd23f', '#ff8fa3', '#7fd4ff', '#ffffff', '#ffb347', '#c9f29b'];
    for (const band of [0, 1]) {
      const yBase = band === 0 ? PITCH.y - 26 : PITCH.y + PITCH.height + 8;
      for (let row = 0; row < CROWD.rows; row++) {
        for (let x = PITCH.x + 6; x < PITCH.x + PITCH.width - 6; x += CROWD.dotGap) {
          dots.push({
            x: x + (Math.random() - 0.5) * 4,
            y: yBase + row * 11,
            colour: palette[Math.floor(Math.random() * palette.length)],
            phase: Math.random() * Math.PI * 2,
            amp: 1 + Math.random() * 2,
          });
        }
      }
    }
    return dots;
  }

  draw(match, now) {
    const ctx = this.ctx;
    this.drawNightSky(ctx);
    this.drawScoreboard(ctx, match);
    this.drawCrowd(ctx, match, now);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, match);
    this.drawBall(ctx, match);
    this.drawConfetti(ctx, match);
    this.drawBanner(ctx, match, now);
    if (match.phase === PHASE.TITLE) this.drawTitle(ctx, match, now);
    if (match.phase === PHASE.FULLTIME) this.drawFullTime(ctx, match);
    if (match.phase === PHASE.HALFTIME) this.drawCentreCard(ctx, 'HALF TIME', match.bannerSub);
    this.drawHelpBar(ctx, match);
  }

  drawNightSky(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#0b1026');
    sky.addColorStop(0.55, '#141b3d');
    sky.addColorStop(1, '#0b1026');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Floodlight glow spilling over the pitch.
    const glow = ctx.createRadialGradient(
      VIEW.width / 2, PITCH.y + PITCH.height / 2, 80,
      VIEW.width / 2, PITCH.y + PITCH.height / 2, 620,
    );
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.14)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  drawScoreboard(ctx, match) {
    const bar = { x: VIEW.width / 2 - 300, y: 8, w: 600, h: 48 };
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 10);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.trim;
    ctx.fillText('EMBER FOXES', bar.x + 108, bar.y + 22);
    ctx.fillStyle = TEAMS.away.trim;
    ctx.fillText('HARBOR HERONS', bar.x + bar.w - 108, bar.y + 22);

    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${match.score.home} — ${match.score.away}`, bar.x + bar.w / 2 - 52, bar.y + 23);
    ctx.font = 'bold 20px "SF Mono", Menlo, monospace';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(match.clockText(), bar.x + bar.w / 2 + 78, bar.y + 23);

    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(match.half === 1 ? '1ST HALF' : '2ND HALF', bar.x + bar.w / 2 + 78, bar.y + 40);
  }

  drawCrowd(ctx, match, now) {
    const excitement = match.crowdExcitement;
    for (const dot of this.crowdDots) {
      const bounce = excitement > 0.05
        ? Math.abs(Math.sin(now * 9 + dot.phase)) * 7 * excitement
        : Math.sin(now * 1.4 + dot.phase) * dot.amp * 0.5;
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPitch(ctx) {
    const { x, y, width: w, height: h } = PITCH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let i = 0; i * PITCH.stripeWidth < w; i++) {
      ctx.fillStyle = STRIPES[i % 2];
      ctx.fillRect(x + i * PITCH.stripeWidth, y, PITCH.stripeWidth, h);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const boxW = 118;
      const boxH = 220;
      const sixW = 52;
      const sixH = 120;
      const bx = side === 0 ? x : x + w - boxW;
      ctx.strokeRect(bx, y + (h - boxH) / 2, boxW, boxH);
      const sx = side === 0 ? x : x + w - sixW;
      ctx.strokeRect(sx, y + (h - sixH) / 2, sixW, sixH);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(side === 0 ? x + 84 : x + w - 84, y + h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cx = side === 0 ? x : x + w;
      for (const cy of [y, y + h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const { x, y, width: w, height: h, goalDepth, goalMouth } = PITCH;
    const mouthTop = y + (h - goalMouth) / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? x - goalDepth : x + w;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(gx, mouthTop, goalDepth, goalMouth);
      // Net mesh.
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let ny = mouthTop; ny <= mouthTop + goalMouth; ny += 11) {
        ctx.beginPath();
        ctx.moveTo(gx, ny);
        ctx.lineTo(gx + goalDepth, ny);
        ctx.stroke();
      }
      for (let nx = gx; nx <= gx + goalDepth; nx += 11) {
        ctx.beginPath();
        ctx.moveTo(nx, mouthTop);
        ctx.lineTo(nx, mouthTop + goalMouth);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop);
      ctx.lineTo(gx, mouthTop + goalMouth);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side === 0 ? x : x + w, mouthTop);
      ctx.lineTo(gx, mouthTop);
      ctx.moveTo(side === 0 ? x : x + w, mouthTop + goalMouth);
      ctx.lineTo(gx, mouthTop + goalMouth);
      ctx.stroke();
    }
  }

  drawPlayers(ctx, match) {
    for (const p of match.players) {
      const team = TEAMS[p.team];
      const isControlled = p === match.controlled && match.phase === PHASE.PLAY;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + PLAYER.radius * 0.8, PLAYER.radius * 0.9, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (isControlled) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Shirt.
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = team.shirtDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius - 2), p.y + Math.sin(p.facing) * (PLAYER.radius - 2));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
      // Stamina arc under the controlled player.
      if (isControlled) {
        const frac = p.stamina / PLAYER.staminaMax;
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = frac > 0.35 ? '#7be382' : '#ff5d5d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 11, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      // Role tag for the keeper.
      if (p.role === 'GK') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillText('GK', p.x, p.y - PLAYER.radius - 8);
      }
    }
  }

  drawBall(ctx, match) {
    const ball = match.ball;
    // Shadow shrinks as the ball rises.
    const shadowScale = Math.max(0.35, 1 - ball.z / 60);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.9, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Patches that spin with the ball, so it reads at speed.
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ball.spin) * 3.4, by + Math.sin(ball.spin) * 3.4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - Math.cos(ball.spin * 1.3) * 3.4, by - Math.sin(ball.spin * 1.3) * 3.4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawConfetti(ctx, match) {
    for (const c of match.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawBanner(ctx, match, now) {
    if (!match.banner || match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME) return;
    const pulse = 1 + Math.sin(now * 6) * 0.03;
    ctx.save();
    ctx.translate(VIEW.width / 2, PITCH.y + PITCH.height / 2 - 40);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(5,8,20,0.85)';
    ctx.strokeText(match.banner, 0, 0);
    ctx.fillStyle = match.phase === PHASE.GOAL ? '#ffd23f' : '#ffffff';
    ctx.fillText(match.banner, 0, 0);
    if (match.bannerSub) {
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.strokeText(match.bannerSub, 0, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(match.bannerSub, 0, 44);
    }
    ctx.restore();
  }

  drawTitle(ctx, match, now) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bob = Math.sin(now * 2) * 4;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5,8,20,0.9)';
    ctx.strokeText('EMBER CUP', VIEW.width / 2, 190 + bob);
    const grad = ctx.createLinearGradient(0, 150, 0, 230);
    grad.addColorStop(0, '#ffd23f');
    grad.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CUP', VIEW.width / 2, 190 + bob);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Lantern-night soccer · 5 v 5 · two halves', VIEW.width / 2, 250);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#ffe1b0';
    ctx.fillText('Ember Foxes  vs  Harbor Herons', VIEW.width / 2, 282);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 340);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Move  WASD / Arrows      Sprint  Shift (stamina)      Shoot  Space (aim with mouse)', VIEW.width / 2, 396);
    ctx.fillText('Pass  X or click toward a teammate      Switch player  Tab      Pause  P', VIEW.width / 2, 420);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('A complete match: two halves, half time, full time — most goals wins the night.', VIEW.width / 2, 462);
  }

  drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(5,8,20,0.9)';
    ctx.strokeText('FULL TIME', VIEW.width / 2, 150);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('FULL TIME', VIEW.width / 2, 150);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Ember Foxes  ${match.score.home} — ${match.score.away}  Harbor Herons`, VIEW.width / 2, 208);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#ffe1b0';
    ctx.fillText(match.bannerSub, VIEW.width / 2, 244);
    // Match stats.
    const rows = [
      ['Shots', match.stats.home.shots, match.stats.away.shots],
      ['Shots on target', match.stats.home.onTarget, match.stats.away.onTarget],
      ['Passes', match.stats.home.passes, match.stats.away.passes],
      ['Possession', `${possessionPct(match, 'home')}%`, `${possessionPct(match, 'away')}%`],
    ];
    ctx.font = '16px system-ui, sans-serif';
    let y = 300;
    for (const [label, h, a] of rows) {
      ctx.fillStyle = '#ff7a1a';
      ctx.textAlign = 'right';
      ctx.fillText(String(h), VIEW.width / 2 - 90, y);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.textAlign = 'center';
      ctx.fillText(label, VIEW.width / 2, y);
      ctx.fillStyle = '#17b8a6';
      ctx.textAlign = 'left';
      ctx.fillText(String(a), VIEW.width / 2 + 90, y);
      y += 30;
    }
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    ctx.fillText('Press R to play again', VIEW.width / 2, y + 22);
  }

  drawCentreCard(ctx, title, sub) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, VIEW.width / 2, 300);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffe1b0';
    ctx.fillText(sub, VIEW.width / 2, 344);
  }

  drawHelpBar(ctx, match) {
    if (match.phase !== PHASE.PLAY) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('WASD move · Shift sprint · Space shoot · X / click pass · Tab switch · P pause', VIEW.width / 2, VIEW.height - 14);
  }
}

function possessionPct(match, teamId) {
  const total = match.possession.home + match.possession.away;
  if (total < 1) return 50;
  return Math.round((match.possession[teamId] / total) * 100);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
