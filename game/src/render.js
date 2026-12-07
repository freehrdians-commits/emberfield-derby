// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text: mown stripes, chalk lines, two goals, a jumping
// crowd, readable kits, a ball that lifts when it is struck, and the scoreboard with its
// clock. Nothing here touches the rules.

import { FIELD, FONT, GOAL, PALETTE, PITCH, STADIUM, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_GOAL = 'goal';

const STRIPE_COUNT = 10;
const CROWD_ROWS = 3;
const CROWD_GAP = 26;

/** The crowd's seats, laid out once: a dot, its home spot and its jump phase. */
function buildCrowd() {
  const seats = [];
  const left = PITCH.x - 74;
  const right = PITCH.x + PITCH.width + 74;
  const top = PITCH.y - 74;
  const bottom = PITCH.y + PITCH.height + 74;
  for (let x = left; x <= right; x += CROWD_GAP) {
    for (let row = 0; row < CROWD_ROWS; row += 1) {
      seats.push({ x, y: top + row * 18, phase: (x * 7 + row * 13) % 10 });
      seats.push({ x, y: bottom - row * 18, phase: (x * 5 + row * 11) % 10 });
    }
  }
  for (let y = top + 40; y <= bottom - 40; y += CROWD_GAP) {
    for (let row = 0; row < CROWD_ROWS; row += 1) {
      seats.push({ x: left + row * 18, y, phase: (y * 3 + row * 17) % 10 });
      seats.push({ x: right - row * 18, y, phase: (y * 9 + row * 7) % 10 });
    }
  }
  return seats;
}

const CROWD_SHIRTS = ['#e8622c', '#1f8a9e', '#f2c94c', '#eef1f5', '#7a4a9e', '#3f9e4d'];

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const crowd = buildCrowd();
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  /** Canvas pixels to logical playfield coordinates (for click aiming). */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = canvas.width / rect.width;
    return {
      x: ((clientX - rect.left) * ratio - offsetX) / scale,
      y: ((clientY - rect.top) * ratio - offsetY) / scale,
    };
  }

  function circle(x, y, radius, fill) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
  }

  function drawCrowd(state) {
    const jump = state.crowd;
    for (let index = 0; index < crowd.length; index += 1) {
      const seat = crowd[index];
      const lift = jump > 0.05 ? Math.abs(Math.sin(state.elapsed * 9 + seat.phase)) * 14 * jump : 0;
      circle(seat.x, seat.y - lift, 5, CROWD_SHIRTS[index % CROWD_SHIRTS.length]);
    }
  }

  function drawPitch() {
    // Mown stripes.
    const stripe = PITCH.width / STRIPE_COUNT;
    for (let index = 0; index < STRIPE_COUNT; index += 1) {
      context.fillStyle = index % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + index * stripe, PITCH.y, stripe + 1, PITCH.height);
    }
    // Chalk: boundary, halfway line, centre circle and spot, boxes and arcs.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    circle(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 'rgba(0,0,0,0)');
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 0, Math.PI * 2);
    context.stroke();
    circle(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, PALETTE.line);
    const boxW = 150;
    const boxH = 250;
    const cy = PITCH.y + PITCH.height / 2;
    context.strokeRect(PITCH.x, cy - boxH / 2, boxW, boxH);
    context.strokeRect(PITCH.x + PITCH.width - boxW, cy - boxH / 2, boxW, boxH);
    const sixW = 62;
    const sixH = 150;
    context.strokeRect(PITCH.x, cy - sixH / 2, sixW, sixH);
    context.strokeRect(PITCH.x + PITCH.width - sixW, cy - sixH / 2, sixW, sixH);
    // Penalty spots.
    circle(PITCH.x + 108, cy, 4, PALETTE.line);
    circle(PITCH.x + PITCH.width - 108, cy, 4, PALETTE.line);
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.height / 2;
    const top = cy - GOAL.width / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const netX = side === 0 ? gx - GOAL.depth : gx;
      // Netting.
      context.fillStyle = PALETTE.goalNet;
      context.fillRect(netX, top, GOAL.depth, GOAL.width);
      context.strokeStyle = PALETTE.goalNet;
      context.lineWidth = 1;
      for (let y = top; y <= top + GOAL.width; y += 12) {
        context.beginPath();
        context.moveTo(netX, y);
        context.lineTo(netX + GOAL.depth, y);
        context.stroke();
      }
      for (let x = netX; x <= netX + GOAL.depth; x += 12) {
        context.beginPath();
        context.moveTo(x, top);
        context.lineTo(x, top + GOAL.width);
        context.stroke();
      }
      // Frame: two posts and the bar.
      context.strokeStyle = PALETTE.goalFrame;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(gx, top);
      context.lineTo(netX + (side === 0 ? 0 : GOAL.depth), top);
      context.lineTo(netX + (side === 0 ? 0 : GOAL.depth), top + GOAL.width);
      context.lineTo(gx, top + GOAL.width);
      context.stroke();
    }
  }

  function drawPlayer(player, controlled) {
    const team = player.team === 0 ? TEAMS.foxes : TEAMS.herons;
    // Shadow.
    circle(player.x + 3, player.y + 5, 13, PALETTE.shadow);
    // Controlled player: a bright ring so the eye finds its own shirt at once.
    if (controlled) {
      context.beginPath();
      context.arc(player.x, player.y, 21, 0, Math.PI * 2);
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2.5;
      context.stroke();
    }
    // Shirt, trim ring, number.
    circle(player.x, player.y, 14, team.shirt);
    context.beginPath();
    context.arc(player.x, player.y, 14, 0, Math.PI * 2);
    context.strokeStyle = team.trim;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = '#ffffff';
    context.font = `bold 13px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(player.number), player.x, player.y + 0.5);
    // Keeper's gloves: two pale dots toward the ball.
    if (player.role === 'keeper') {
      circle(player.x + player.facing * 10, player.y - 8, 3.5, '#f2f5f7');
      circle(player.x + player.facing * 10, player.y + 8, 3.5, '#f2f5f7');
    }
    // Stamina bar under a tired player.
    if (player.stamina < 45) {
      const width = 30;
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(player.x - width / 2, player.y + 20, width, 5);
      context.fillStyle = player.stamina < 20 ? '#e5534b' : '#ffc53d';
      context.fillRect(player.x - width / 2, player.y + 20, width * (player.stamina / 100), 5);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const radius = 9 * (1 + 0.45 * ball.lift);
    // Shadow stays on the grass while the ball rises.
    circle(ball.x + 2, ball.y + 6, 8, PALETTE.shadow);
    circle(ball.x, ball.y - ball.lift * 26, radius, PALETTE.ball);
    context.beginPath();
    context.arc(ball.x, ball.y - ball.lift * 26, radius, 0, Math.PI * 2);
    context.strokeStyle = PALETTE.ballPatch;
    context.lineWidth = 1.5;
    context.stroke();
    circle(ball.x - 2, ball.y - ball.lift * 26 - 2, 2.5, PALETTE.ballPatch);
    circle(ball.x + 3, ball.y - ball.lift * 26 + 2, 2, PALETTE.ballPatch);
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      if (!piece.active) continue;
      context.fillStyle = piece.color;
      context.fillRect(piece.x - 3, piece.y - 2, 6, 4);
    }
  }

  function drawScoreboard(state) {
    const boardW = 520;
    const boardH = 48;
    const x = (FIELD.width - boardW) / 2;
    const y = 12;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, boardW, boardH, 10);
    context.fill();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `bold 24px ${FONT}`;
    context.fillStyle = TEAMS.foxes.shirt;
    context.fillText('FOX', x + 56, y + boardH / 2);
    context.fillStyle = PALETTE.text;
    context.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + boardW / 2 - 34, y + boardH / 2);
    context.fillStyle = TEAMS.herons.shirt;
    context.fillText('HER', x + boardW - 148, y + boardH / 2);
    // The clock, boxed off at the panel's right end.
    context.fillStyle = 'rgba(255, 255, 255, 0.16)';
    context.fillRect(x + boardW - 92, y + 8, 82, boardH - 16);
    context.font = `bold 24px ${FONT}`;
    context.fillStyle = PALETTE.banner;
    context.fillText(formatClock(state.clock), x + boardW - 51, y + boardH / 2);
    // Stadium name, small, in the dark strip below the near stand.
    context.font = `600 15px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    context.fillText(`${STADIUM}  ·  5-a-side derby`, FIELD.width / 2, FIELD.height - 8);
  }

  function drawBanner(text, subtext) {
    context.fillStyle = PALETTE.panel;
    const width = 560;
    const height = subtext ? 132 : 96;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2 - 40;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `bold 52px ${FONT}`;
    context.fillStyle = PALETTE.banner;
    context.fillText(text, FIELD.width / 2, y + (subtext ? 46 : height / 2));
    if (subtext) {
      context.font = `600 21px ${FONT}`;
      context.fillStyle = PALETTE.text;
      context.fillText(subtext, FIELD.width / 2, y + 96);
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 120 + lines.length * 34 + 52;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `bold 40px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.fillText(title, FIELD.width / 2, y + 52);
    context.font = `21px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    lines.forEach((line, index) => {
      context.fillText(line, FIELD.width / 2, y + 106 + index * 34);
    });
    context.font = `bold 22px ${FONT}`;
    context.fillStyle = PALETTE.banner;
    context.fillText(prompt, FIELD.width / 2, y + height - 30);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    // Stands behind the crowd ring.
    context.fillStyle = PALETTE.stand;
    context.fillRect(PITCH.x - 88, PITCH.y - 88, PITCH.width + 176, PITCH.height + 176);
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(PITCH.x - 88, PITCH.y - 88, PITCH.width + 176, 16);
    context.fillRect(PITCH.x - 88, PITCH.y + PITCH.height + 72, PITCH.width + 176, 16);
    drawCrowd(state);
    drawPitch();
    drawGoals();
    // Players sorted so the lower ones draw over the higher ones.
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) {
      const index = state.players.indexOf(player);
      drawPlayer(player, screen === SCREEN_PLAY && index === state.controlled);
    }
    drawBall(state);
    drawConfetti(state);
    drawScoreboard(state);

    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFIELD DERBY', [
        'Ember Foxes  vs  Azure Herons — a two-minute 5-a-side match',
        'Move: WASD or arrows · Sprint: Shift (watch stamina)',
        'Pass: X · Shoot: Space, or click where you want the ball to go',
        'Outscore the Herons before the clock runs out.',
      ], 'Press Space or click to kick off');
    } else if (screen === SCREEN_GOAL) {
      const scorer = state.goalTeam === 0 ? TEAMS.foxes.name : TEAMS.herons.name;
      drawBanner('GOAL!', `${scorer} score — ${state.score[0]} – ${state.score[1]}`);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Take a breath. The clock is waiting.'], 'Press P or Space to play on');
    } else if (screen === SCREEN_OVER) {
      const fox = state.score[0];
      const her = state.score[1];
      const result = fox > her ? 'FOXES WIN THE DERBY!' : fox < her ? 'HERONS TAKE IT' : 'A DERBY DRAW';
      drawPanel('FULL TIME', [
        `${TEAMS.foxes.name} ${fox} – ${her} ${TEAMS.herons.name}`,
        result,
        best > 0 ? `Best Foxes margin this browser: ${best}` : 'No Foxes win banked yet — go again.',
      ], 'Press R or Space for a rematch');
    }
  }

  return { draw, resize, toField };
}
