# Emberfield Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/freehrdians-commits/emberfield-derby/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/freehrdians-commits/emberfield-derby/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete, original 5-a-side soccer game that runs in a desktop browser from static
files, with no network request. The Ember Foxes host the Azure Herons at Emberfield Park
for a two-minute derby under lights.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with `node serve.ts` and open
http://localhost:8080). You control the Fox in the white ring — the Fox nearest the ball:

- **Move:** WASD or arrow keys
- **Sprint:** Shift — sprinting drains stamina, shown under a tired player; ease off to recover
- **Pass:** X — to the teammate best placed in the direction you are moving
- **Shoot:** Space, or click where you want the ball to go — aim for the corners, the keeper
  holds the middle and guesses late

Outscore the Herons before the two-minute clock runs out. Goals bring a crowd that jumps
to its feet, confetti and a GOAL! banner; the conceding team kicks off again. Press R for
a rematch at full time.

## What is in the game

- A marked pitch (stripes, halfway line, centre circle, boxes, penalty spots) with two
  goals and nets, ringed by a crowd that reacts to goals
- Two teams of five — keeper, two defenders, a midfielder and a forward — with readable
  kits, numbers and stamina
- A ball with real pace: passes travel, shots rise, the keeper smothers what comes
  straight at him and is beaten by the corners
- Teammate and opponent AI: pressing, goal-side cover, keeper positioning, and forwards
  who shoot when they get close
- A scoreboard with the score and the match clock, and a match that ends at full time
- Synthesised WebAudio sounds (kick, whistle, cheer, groan) — no audio files

All art is drawn on canvas and all sound is synthesised — no image, audio or library
files, and nothing fetched from the network.

## Layout

- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
- `screenshots/` — four real renders of the game (kickoff, open play, a goal, full time)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `serve.ts` — a tiny static server for local play-testing

## Entry

Built for the [make.fun](https://make.fun/c/best-soccer-game-20261207-1600) bounty
"Make the best soccer game" (`best-soccer-game-20261207-1600`).
