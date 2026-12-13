# Game Manager Bot

Helps play board games in a scribble.pub room. For now, it places up to 6 dice that people roll with its canvas
controls.

See an example of this bot at https://scribble.pub/docs/animations#animation-modes.

## How to Invoke

Tag @GameManagerBot with a command in any room it was invited to:

| Command                | Does                                                  |
|------------------------|-------------------------------------------------------|
| `@GameManagerBot dice` | Places a rolled isometric die in the first free slot. |

The first `dice` puts the bot's menu on the canvas. The menu shows "➕ Add a die" while a slot is free, and
"➖ Remove a die" and "🎲 Roll all" when there are any dice.

A die is two layers: the outline, and a `manual` layer above it with a frame for each of the 24 ways a die can show its
three faces, rolled with `sp.setPlayhead`. Dice sit in a row of slots from the top-left corner, with each slot's local
IDs 1000 apart.

The bot is stateless: its canvas memory is `{ dice: [slots] }`, from which it rebuilds the menu on each change and on
`sp.resync`.

The bot needs the drawing and fill tool permissions: the pips are wider than 2.5.

## Configuration

| Variable    |          |                                                               |
|-------------|----------|---------------------------------------------------------------|
| `BOT_TOKEN` | required | The bot's API token.                                          |
| `BASE_URL`  | optional | Overrides the platform URL; for local or self-hosted servers. |
| `PORT`      | optional | The port of `npm run dev`, 3006 by default.                   |

Commands live in `src/index.ts`, one function per command, so new games plug in there.
