// The match itself, with no drawing and no browser in it: ten players, a ball, goals, a
// clock, stamina and the whistle. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import { BALL, FIELD, GOAL, GOAL_PAUSE, KICK, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;

const ROLES = ['keeper', 'defender', 'defender', 'midfielder', 'forward'];
/** Formation spots, as fractions of the pitch from a team's own goal line. */
const SPOTS = [
  { x: 0.05, y: 0.5 },
  { x: 0.24, y: 0.26 },
  { x: 0.24, y: 0.74 },
  { x: 0.4, y: 0.5 },
  { x: 0.62, y: 0.5 },
];
const CONFETTI_COLORS = ['#ffc53d', '#e8622c', '#1f8a9e', '#f2f5f7', '#ff7a59'];

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      players.push({
        team,
        role: ROLES[index],
        number: index + 1,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        facing: team === 0 ? 1 : -1,
        stamina: PLAYER.staminaMax,
        tackleTimer: 0,
        kickTimer: 0,
        homeX: 0,
        homeY: 0,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, lift: 0, owner: null, lastTouch: 0 };
  const confetti = [];
  for (let index = 0; index < 90; index += 1) {
    confetti.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, color: CONFETTI_COLORS[0] });
  }
  const state = {
    players,
    ball,
    confetti,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'play',
    goalTimer: 0,
    goalTeam: -1,
    crowd: 0,
    controlled: 4,
    elapsed: 0,
  };

  /** The x of the goal a team attacks: Foxes run left to right, Herons right to left. */
  function attackGoalX(team) {
    return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  }

  function ownGoalX(team) {
    return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  }

  function goalCentreY() {
    return PITCH.y + PITCH.height / 2;
  }

  function placeFormation(kickoffTeam) {
    for (const player of players) {
      const spot = SPOTS[player.number - 1];
      const fromOwn = player.team === 0 ? spot.x : 1 - spot.x;
      player.homeX = PITCH.x + fromOwn * PITCH.width;
      player.homeY = PITCH.y + spot.y * PITCH.height;
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.facing = player.team === 0 ? 1 : -1;
      player.tackleTimer = 0;
      player.kickTimer = 0;
    }
    // The kickoff forward starts on the ball; everyone else holds their spot.
    const forward = players[kickoffTeam * 5 + 4];
    forward.x = PITCH.x + PITCH.width / 2;
    forward.y = PITCH.y + PITCH.height / 2;
    forward.kickTimer = 0.5;
    ball.x = forward.x + 22 * forward.facing;
    ball.y = forward.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.lift = 0;
    ball.owner = forward;
    ball.lastTouch = kickoffTeam;
    state.controlled = kickoffTeam === 0 ? 4 : nearestOutfield(0);
  }

  function nearestOutfield(team) {
    let best = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      if (player.team !== team || player.role === 'keeper') continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = index;
      }
    }
    return best;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = -1;
    state.crowd = 0;
    state.elapsed = 0;
    for (const piece of confetti) piece.active = false;
    placeFormation(0);
  }

  function kickoff(concedingTeam) {
    state.phase = 'play';
    state.goalTeam = -1;
    placeFormation(concedingTeam);
  }

  function burstConfetti(goalX, scorer) {
    for (const piece of confetti) {
      if (piece.active) continue;
      piece.active = true;
      piece.x = goalX + (random() - 0.5) * 120;
      piece.y = goalCentreY() + (random() - 0.5) * 160;
      piece.vx = (random() - 0.5) * 320;
      piece.vy = -120 - random() * 260;
      piece.life = 1.4 + random() * 0.9;
      piece.color = CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)];
    }
    void scorer;
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.phase = 'goal';
    state.goalTimer = GOAL_PAUSE;
    state.goalTeam = team;
    state.crowd = 1;
    ball.owner = null;
    ball.vx = 0;
    ball.vy = 0;
    burstConfetti(attackGoalX(team), team);
  }

  function movePlayer(player, dx, dy, sprint, dt) {
    const length = Math.sqrt(dx * dx + dy * dy);
    let speed = PLAYER.walk;
    if (sprint && player.stamina > PLAYER.staminaFloor) {
      speed = PLAYER.sprint;
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    }
    if (length > 0.01) {
      player.vx = (dx / length) * speed;
      player.vy = (dy / length) * speed;
      player.facing = dx !== 0 ? Math.sign(dx) : player.facing;
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    player.x = clamp(player.x + player.vx * dt, PITCH.x - GOAL.depth, PITCH.x + PITCH.width + GOAL.depth);
    player.y = clamp(player.y + player.vy * dt, PITCH.y, PITCH.y + PITCH.height);
    // Keepers stay home: they guard the line itself, they do not chase upfield.
    if (player.role === 'keeper') {
      const gx = ownGoalX(player.team);
      const home = player.team === 0 ? gx + 12 : gx - 12;
      player.x = clamp(player.x, Math.min(home, gx) - 6, Math.max(home, gx) + 6);
      player.y = clamp(player.y, goalCentreY() - GOAL.width, goalCentreY() + GOAL.width);
    }
  }

  function steerToward(player, tx, ty, sprint, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4) {
      movePlayer(player, 0, 0, false, dt);
      return;
    }
    movePlayer(player, dx / d, dy / d, sprint, dt);
  }

  function passBall(from, dirX, dirY) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== from.team || mate === from) continue;
      const dx = mate.x - from.x;
      const dy = mate.y - from.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 30) continue;
      const align = (dx * dirX + dy * dirY) / d;
      const score = align * 2 - d / 500;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best === null) return false;
    const dx = best.x - from.x;
    const dy = best.y - from.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    ball.owner = null;
    ball.vx = (dx / d) * KICK.passSpeed;
    ball.vy = (dy / d) * KICK.passSpeed;
    ball.lastTouch = from.team;
    from.kickTimer = KICK.noTrap;
    return true;
  }

  function shootBall(from, aimX, aimY) {
    const gx = attackGoalX(from.team);
    const cy = goalCentreY();
    const targetX = aimX === undefined ? gx : aimX;
    const targetY = aimY === undefined ? cy + (random() - 0.5) * GOAL.width * 0.7 : aimY;
    const dx = targetX - from.x;
    const dy = targetY - from.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    ball.owner = null;
    ball.vx = (dx / d) * KICK.shotSpeed;
    ball.vy = (dy / d) * KICK.shotSpeed;
    ball.lift = KICK.shotLift;
    ball.lastTouch = from.team;
    from.kickTimer = KICK.noTrap;
    return true;
  }

  function tryTackle(defender) {
    const owner = ball.owner;
    if (owner === null || owner.team === defender.team || defender.tackleTimer > 0) return 0;
    // A player who has just won the ball gets a heartbeat to settle it.
    if (owner.kickTimer > 0) return 0;
    if (distance(defender.x, defender.y, owner.x, owner.y) > 26) return 0;
    defender.tackleTimer = PLAYER.tackleCooldown;
    if (random() < 0.45) {
      const dir = defender.team === 0 ? 1 : -1;
      ball.owner = null;
      ball.vx = dir * PLAYER.tacklePower * (0.7 + random() * 0.6);
      ball.vy = (random() - 0.5) * PLAYER.tacklePower;
      ball.lastTouch = defender.team;
      return EVENT_TACKLE;
    }
    return 0;
  }

  function aiThink(player, dt) {
    const owner = ball.owner;
    const myGoal = ownGoalX(player.team);
    const theirGoal = attackGoalX(player.team);
    // With the ball: shoot when close, pass when pressed, dribble upfield otherwise.
    if (owner === player) {
      const goalDistance = distance(player.x, player.y, theirGoal, goalCentreY());
      let pressed = false;
      for (const foe of players) {
        if (foe.team !== player.team && distance(foe.x, foe.y, player.x, player.y) < 46) pressed = true;
      }
      if (goalDistance < 300 && random() < 0.35) {
        shootBall(player);
        return EVENT_KICK;
      }
      if (pressed && random() < 0.5) {
        const dirX = player.team === 0 ? 1 : -1;
        if (passBall(player, dirX, (random() - 0.5) * 1.4)) return EVENT_KICK;
      }
      const tx = player.x + (player.team === 0 ? 120 : -120);
      const ty = goalCentreY() + (player.y - goalCentreY()) * 0.5;
      steerToward(player, tx, ty, false, dt);
      return 0;
    }
    // Keeper: hold near the centre of the line, shading only a quarter of the ball's
    // offset — he does not mirror the ball, and he does not chase a struck ball's
    // line: a save happens when the shot passes through where he is standing, so a
    // shot aimed at the corner beats him and a central one does not.
    if (player.role === 'keeper') {
      const home = player.team === 0 ? myGoal + 12 : myGoal - 12;
      const targetY = goalCentreY() + (ball.y - goalCentreY()) * 0.25;
      steerToward(player, home, targetY, false, dt);
      return 0;
    }
    // Loose ball: the nearest two chase it.
    if (owner === null) {
      let rank = 0;
      for (const mate of players) {
        if (mate.team !== player.team || mate.role === 'keeper') continue;
        if (distance(mate.x, mate.y, ball.x, ball.y) < distance(player.x, player.y, ball.x, ball.y)) rank += 1;
      }
      if (rank < 2) {
        steerToward(player, ball.x, ball.y, true, dt);
        return 0;
      }
    }
    // Defending: press the carrier; attacking: hold a shifted formation spot.
    const hasBall = owner !== null && owner.team === player.team;
    const shiftX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.28;
    const shiftY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
    let tx = player.homeX + shiftX * (hasBall ? 1 : 0.6);
    let ty = player.homeY + shiftY;
    if (owner !== null && owner.team !== player.team) {
      let rank = 0;
      for (const mate of players) {
        if (mate.team !== player.team || mate.role === 'keeper') continue;
        if (distance(mate.x, mate.y, owner.x, owner.y) < distance(player.x, player.y, owner.x, owner.y)) rank += 1;
      }
      if (rank === 0) {
        steerToward(player, owner.x, owner.y, true, dt);
        return 0;
      }
      // Second presser cuts the lane goal-side.
      tx = owner.x + (player.team === 0 ? 70 : -70);
      ty = owner.y;
    }
    steerToward(player, tx, ty, false, dt);
    return 0;
  }

  /**
   * One fixed step. `control` drives the Foxes' controlled player: {dx, dy, sprint, pass,
   * shoot, aimX, aimY}. Pass and shoot are one-shot flags the caller clears. With
   * `backdrop` set (the title screen) the players kick about but the clock never runs
   * and nobody scores.
   */
  function step(dt, control, backdrop) {
    let events = 0;
    state.elapsed += dt;
    state.crowd = Math.max(0, state.crowd - 0.22 * dt);
    for (const piece of confetti) {
      if (!piece.active) continue;
      piece.life -= dt;
      if (piece.life <= 0) {
        piece.active = false;
        continue;
      }
      piece.vy += 420 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
    }
    for (const player of players) {
      if (player.tackleTimer > 0) player.tackleTimer -= dt;
      if (player.kickTimer > 0) player.kickTimer -= dt;
    }
    if (ball.lift > 0) ball.lift = Math.max(0, ball.lift - 1.1 * dt);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) kickoff(state.goalTeam === 0 ? 1 : 0);
      return 0;
    }
    if (state.phase === 'over') return 0;

    if (!backdrop) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        ball.owner = null;
        return EVENT_OVER;
      }
    }

    const controlled = players[state.controlled];
    // The human side: move, pass, shoot.
    if (controlled !== undefined && ball.owner !== controlled) {
      // Control follows the ball: whoever is nearest takes the shirt.
      state.controlled = nearestOutfield(0);
    }
    const me = players[state.controlled];
    if (me !== undefined) {
      movePlayer(me, control.dx, control.dy, control.sprint, dt);
      if (ball.owner === me) {
        if (control.pass) {
          const dirX = Math.abs(control.dx) > 0.1 ? control.dx : me.facing;
          const dirY = control.dy;
          if (passBall(me, dirX, dirY)) events |= EVENT_KICK;
        } else if (control.shoot) {
          shootBall(me, control.aimX, control.aimY);
          events |= EVENT_KICK;
        }
      }
    }
    // Everyone else thinks for themselves.
    for (let index = 0; index < players.length; index += 1) {
      if (index === state.controlled) continue;
      events |= aiThink(players[index], dt);
    }
    // Tackles: any defender close to the carrier may win it.
    for (const player of players) events |= tryTackle(player);

    // The ball: dribbled by its owner, or flying free.
    if (ball.owner !== null) {
      const owner = ball.owner;
      ball.x = owner.x + owner.facing * 20;
      ball.y = owner.y + 4;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
    } else {
      const damp = Math.max(0, 1 - BALL.friction * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const cy = goalCentreY();
      const inMouth = Math.abs(ball.y - cy) < GOAL.width / 2;
      // Goal: the ball's centre crosses the line inside the posts. A backdrop
      // kickabout never scores: its goal line is a wall like any other.
      if (!backdrop && ball.x > PITCH.x + PITCH.width && inMouth) {
        scoreGoal(0);
        return events | EVENT_GOAL;
      }
      if (!backdrop && ball.x < PITCH.x && inMouth) {
        scoreGoal(1);
        return events | EVENT_GOAL;
      }
      if (ball.x < PITCH.x + BALL.radius) {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
      if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
      if (ball.y < PITCH.y + BALL.radius) {
        ball.y = PITCH.y + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.55;
      }
      if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
        ball.y = PITCH.y + PITCH.height - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.55;
      }
      // A keeper smothers a fast ball on his line when he is on it: a save, not a
      // goal. Whether he is on it is positioning — he holds the centre and dives
      // late, so a shot to the corner beats him.
      if (Math.abs(ball.vx) > 420) {
        for (const player of players) {
          if (player.role !== 'keeper') continue;
          if (distance(player.x, player.y, ball.x, ball.y) < 20) {
            ball.vx = -ball.vx * 0.25;
            ball.vy = (random() - 0.5) * 300;
            ball.lastTouch = player.team;
            events |= EVENT_SAVE;
            break;
          }
        }
      }
      // Trap a loose ball: the nearest player settles it.
      if (ball.owner === null) {
        let best = null;
        let bestDistance = Infinity;
        for (const player of players) {
          if (player.kickTimer > 0) continue;
          const d = distance(player.x, player.y, ball.x, ball.y);
          if (d < PLAYER.trapRadius && d < bestDistance) {
            best = player;
            bestDistance = d;
          }
        }
        const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        if (best !== null && ballSpeed < 430) {
          ball.owner = best;
          ball.vx = 0;
          ball.vy = 0;
          ball.lift = 0;
          best.kickTimer = 0.5;
          if (best.team === 0 && best.role !== 'keeper') state.controlled = players.indexOf(best);
        }
      }
    }
    // Separate overlapping players so the pack never stacks into one dot.
    for (let a = 0; a < players.length; a += 1) {
      for (let b = a + 1; b < players.length; b += 1) {
        const pa = players[a];
        const pb = players[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          pa.x -= nx * push;
          pa.y -= ny * push;
          pb.x += nx * push;
          pb.y += ny * push;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, attackGoalX, ownGoalX, goalCentreY };
}
