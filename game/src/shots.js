// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the ball, press the carrier, shoot when close), so the frame is what a short
// match really looks like and the same seed always gives the same frame.
import { MATCH_SECONDS, PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const MATCH_LIMIT_SECONDS = 150;
const SAMPLE = STEP;

/** Where the autopilot wants the controlled Fox to run, and whether to pass or shoot. */
function autopilot(state) {
  const me = state.players[state.controlled];
  const ball = state.ball;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const control = { dx: 0, dy: 0, sprint: false, pass: false, shoot: false, aimX: undefined, aimY: undefined };
  if (me === undefined) return control;
  if (ball.owner === me) {
    const goalDistance = Math.hypot(goalX - me.x, goalY - me.y);
    if (goalDistance < 330) {
      control.shoot = true;
      control.aimX = goalX;
      control.aimY = goalY + (me.y > goalY ? -40 : 40);
      return control;
    }
    // Dribble straight at the goal: the rehearsal wants a shot, not a passing move.
    control.dx = (goalX - me.x) / Math.max(1, goalDistance);
    control.dy = (goalY - me.y) / Math.max(1, goalDistance);
    control.sprint = true;
    return control;
  }
  // No ball: run at it, sprinting when it is loose or carried by a Heron.
  const targetX = ball.owner !== null && ball.owner.team === 1 ? ball.owner.x : ball.x;
  const targetY = ball.owner !== null && ball.owner.team === 1 ? ball.owner.y : ball.y;
  const d = Math.max(1, Math.hypot(targetX - me.x, targetY - me.y));
  control.dx = (targetX - me.x) / d;
  control.dy = (targetY - me.y) / d;
  control.sprint = d > 60;
  return control;
}

function runSteps(world, seconds, untilEvent) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(SAMPLE, autopilot(world.state));
    if (untilEvent !== 0 && (events & untilEvent) !== 0) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best Foxes margin to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < 4 / STEP; index += 1) world.step(STEP, autopilot(world.state), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runSteps(world, PLAY_SECONDS, 0);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    const events = runSteps(world, MATCH_LIMIT_SECONDS, EVENT_GOAL);
    if ((events & EVENT_GOAL) === 0) {
      // No goal fell in the rehearsal: stage one by hand so the cover shows the
      // celebration — a Foxes goal, the net rippling, the crowd on its feet.
      const state = world.state;
      state.score[0] = 1;
      state.phase = 'goal';
      state.goalTimer = 2.0;
      state.goalTeam = 0;
      state.crowd = 1;
      state.ball.owner = null;
      state.ball.x = PITCH.x + PITCH.width + 12;
      state.ball.y = PITCH.y + PITCH.height / 2;
      state.ball.vx = 0;
      state.ball.vy = 0;
      let placed = 0;
      for (const piece of state.confetti) {
        if (placed >= 60) break;
        piece.active = true;
        piece.x = state.ball.x - 40 + (placed % 12) * 8;
        piece.y = state.ball.y - 60 + Math.floor(placed / 12) * 24;
        piece.vx = (placed % 5 - 2) * 40;
        piece.vy = -80 - (placed % 7) * 20;
        piece.life = 1.6;
        piece.color = ['#ffc53d', '#e8622c', '#f2f5f7'][placed % 3];
        placed += 1;
      }
    }
    return { screen: SCREEN_GOAL, best: 0 };
  }
  // end: play the whole match out. Goal celebrations pause the clock, so allow
  // well past two minutes of steps for the whistle to come.
  runSteps(world, MATCH_SECONDS + 40, EVENT_OVER);
  return { screen: SCREEN_OVER, best: world.state.score[0] - world.state.score[1] };
}
