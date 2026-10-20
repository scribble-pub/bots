# Game Manager Bot

Helps play board games in a scribble.pub room. For now, it places a die that people roll with `/roll` in the chat.

See an example of this bot at https://scribble.pub/docs/animations#animation-modes.

## How to Invoke

Tag @GameManagerBot with a command in any room it was invited to:

| Command                | Does                                                                              |
|------------------------|-----------------------------------------------------------------------------------|
| `@GameManagerBot dice` | Places an isometric die in the top-left corner, or puts it back as it was drawn. |

The die is two layers: the outline, and a `roll` layer above it with a frame for each of the 24 ways a die can show its
three faces. There is one die per room: a new command draws it under the same local IDs, replacing the old one.

The bot needs the drawing and fill tool permissions: the pips are wider than 2.5.

## Configuration

| Variable    |          |                                                               |
|-------------|----------|---------------------------------------------------------------|
| `BOT_TOKEN` | required | The bot's API token.                                          |
| `BASE_URL`  | optional | Overrides the platform URL; for local or self-hosted servers. |
| `PORT`      | optional | The port of `npm run dev`, 3006 by default.                   |

Commands live in `src/index.ts`, one function per command, so new games plug in there.
