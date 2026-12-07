// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The pitch sits inside a crowd ring: the crowd is the frame, the pitch is the game.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle, inside the crowd ring. */
export const PITCH = { x: 96, y: 96, width: 1088, height: 528 };

/** A goal mouth, centred on each end line: its width and how deep the net reads. */
export const GOAL = { width: 132, depth: 30 };

/** One match, in seconds: a two-minute derby, then full time. */
export const MATCH_SECONDS = 120;

/** Seconds a goal celebration holds the game before the conceding team kicks off. */
export const GOAL_PAUSE = 2.6;

export const BALL = { radius: 9, friction: 0.55, maxSpeed: 980 };

export const PLAYER = {
  radius: 14,
  walk: 235,
  sprint: 335,
  /** Seconds a sprinting player can keep it up before the legs go. */
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 13,
  /** Below this stamina a player jogs instead of sprinting. */
  staminaFloor: 12,
  /** How close a player must be to trap a loose ball. */
  trapRadius: 26,
  /** Seconds after a tackle before the same player can tackle again. */
  tackleCooldown: 0.9,
  /** How far a tackle knocks the ball loose. */
  tacklePower: 320,
};

export const KICK = {
  /** A pass travels this fast; a shot faster still. */
  passSpeed: 560,
  shotSpeed: 900,
  /** A shot rises: the ball's drawn size grows while it flies. */
  shotLift: 0.9,
  /** Seconds a kicked ball cannot be trapped again by its kicker's team. */
  noTrap: 0.18,
};

/** Five a side: a keeper, two defenders, a midfielder and a forward, per team. */
export const TEAM_SIZE = 5;

export const TEAMS = {
  foxes: {
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8622c',
    trim: '#ffd9a8',
    socks: '#7a2d12',
    attackX: 1,
  },
  herons: {
    name: 'Azure Herons',
    short: 'HER',
    shirt: '#1f8a9e',
    trim: '#bfeef7',
    socks: '#0d4a57',
    attackX: -1,
  },
};

/** The stadium: two original clubs under lights at Emberfield Park. */
export const STADIUM = 'Emberfield Park';

export const PALETTE = {
  backdrop: '#0c1420',
  stand: '#16233a',
  standRoof: '#0a1220',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: '#eef6ee',
  goalFrame: '#f4f6f8',
  goalNet: 'rgba(244, 246, 248, 0.55)',
  ball: '#f5f2e8',
  ballPatch: '#20242c',
  text: '#f2f5f7',
  muted: '#aebac7',
  panel: 'rgba(10, 18, 32, 0.88)',
  banner: '#ffc53d',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberfield-derby.best';
