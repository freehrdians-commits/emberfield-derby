// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The match moves between five screens: title, play, goal, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best margin then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let goalShownAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.whistle(1);
    announce('Playing. Foxes kick off. Two minutes on the clock.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const margin = world.state.score[0] - world.state.score[1];
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    sound.whistle(3);
    announce(`Full time. Foxes ${world.state.score[0]}, Herons ${world.state.score[1]}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startMatch();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return { actions, click };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: a kickabout with nobody keeping score.
      const idle = { dx: 0, dy: 0, sprint: false, pass: false, shoot: false, aimX: undefined, aimY: undefined };
      world.step(STEP, idle, true);
      return;
    }
    const { actions, click } = handleActions();
    const direction = input.direction();
    let aimX;
    let aimY;
    if (click !== null) {
      const fieldPoint = renderer.toField(click.x, click.y);
      aimX = fieldPoint.x;
      aimY = fieldPoint.y;
    }
    const control = {
      dx: direction.dx,
      dy: direction.dy,
      sprint: input.sprint(),
      pass: (actions & ACTION_PASS) !== 0,
      shoot: (actions & ACTION_SHOOT) !== 0,
      aimX,
      aimY,
    };
    const events = world.step(STEP, control);
    if (events & EVENT_KICK) sound.kick();
    if (events & EVENT_SAVE) sound.save();
    if (events & EVENT_TACKLE) sound.kick();
    if (events & EVENT_GOAL) {
      screen = SCREEN_GOAL;
      goalShownAt = performance.now();
      if (world.state.goalTeam === 0) sound.cheer();
      else sound.groan();
      announce(`Goal! Foxes ${world.state.score[0]}, Herons ${world.state.score[1]}.`);
    }
    if (events & EVENT_OVER) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_GOAL && now - goalShownAt > 2600) {
      screen = SCREEN_PLAY;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      handleActions();
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running match rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // R restarts a finished match at once.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER) startMatch();
  });

  announce('Emberfield Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
