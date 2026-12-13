import { serve } from "@hono/node-server"
import ScribblePubBot, { type Action, type Json, type MenuButton } from "@scribble-pub/bot-sdk"
import { Hono } from "hono"
import { handle } from "hono/aws-lambda"
import { MAX_DICE, placeDice, removeDice, rollDice } from "./dice.js"

const BOT_TOKEN = process.env.BOT_TOKEN

if (!BOT_TOKEN) {
    throw new Error("BOT_TOKEN environment variable is not set")
}

const bot = new ScribblePubBot({ token: BOT_TOKEN, baseUrl: process.env.BASE_URL })

// What the bot keeps about a canvas: the slots its dice are in.
type Memory = { dice: number[] }

function readMemory(memory: Json | undefined): Memory {
    const dice = (memory as Partial<Memory> | undefined)?.dice
    return { dice: Array.isArray(dice) ? dice : [] }
}

/** What a button does, in its payload. `count` is how many dice the person meant to end up with. */
type Press = { do: "add"; count: number } | { do: "remove"; count: number } | { do: "rollAll" }

function button(id: string, label: string, press: Press): MenuButton {
    return { id, label, payload: press }
}

/** The menu for the dice in memory. */
function menu({ dice }: Memory): MenuButton[] {
    const buttons: MenuButton[] = []
    if (dice.length < MAX_DICE) {
        buttons.push(button("add", "➕ Add a die", { do: "add", count: dice.length + 1 }))
    }
    if (dice.length > 0) {
        buttons.push(
            button("remove", "➖ Remove a die", { do: "remove", count: dice.length - 1 }),
            button("roll.all", "🎲 Roll all", { do: "rollAll" }),
        )
    }
    return buttons
}

/** Writes the memory and the menu that goes with it. */
function remember(memory: Memory): Action[] {
    return [
        { type: "sp.setMemory", memory },
        { type: "sp.setMenu", buttons: menu(memory) },
    ]
}

function addDie(memory: Memory): Action[] {
    const slot = Array.from({ length: MAX_DICE }, (_, i) => i + 1).find(
        (s) => !memory.dice.includes(s),
    )
    if (slot === undefined) {
        return []
    }
    return [...placeDice(slot), ...remember({ dice: [...memory.dice, slot].sort((a, b) => a - b) })]
}

function removeDie(memory: Memory): Action[] {
    const die = memory.dice.at(-1)
    if (die === undefined) {
        return []
    }
    return [...removeDice(die), ...remember({ dice: memory.dice.slice(0, -1) })]
}

function handlePress(press: Press, memory: Memory): Action[] {
    switch (press.do) {
        // Compare memory with the intended count, so simultaneous presses don't overshoot.
        case "add":
            return memory.dice.length < press.count ? addDie(memory) : []
        case "remove":
            return memory.dice.length > press.count ? removeDie(memory) : []
        case "rollAll":
            return memory.dice.map(rollDice)
        default:
            return []
    }
}

/** Called by the first word after the bot's tag, e.g. `@GameManagerBot dice`. */
const commands: Record<string, (memory: Memory, args: string[]) => Action[]> = {
    dice: (memory) => addDie(memory),
}

bot.on("chat.addressed", (trigger) => {
    const [name = "", ...args] = trigger.text
        .replace(/^\s*@\S+\s*/, "")
        .trim()
        .split(/\s+/)
    const command = commands[name.toLowerCase()]
    if (command) {
        return command(readMemory(trigger.spMemory), args)
    }
    return [
        {
            type: "chat.addMessage",
            text: `I know these commands: ${Object.keys(commands).join(", ")}.`,
            replyTo: { messageId: trigger.messageId },
        },
    ]
})

bot.on("button.pressed", (trigger) =>
    handlePress(trigger.payload as Press, readMemory(trigger.spMemory)),
)

// A new canvas - empty after a clear, a gallery drawing, or a backup after a restart: the menu follows its memory.
bot.on("sp.resync", (trigger) => [
    { type: "sp.setMenu", buttons: menu(readMemory(trigger.spMemory)) },
])

const app = new Hono()

app.post("/webhook", (c) => bot.handleHook(c.req.raw))

export const handler = handle(app)

if (process.env.NODE_ENV === "development") {
    const port = Number(process.env.PORT ?? 3006)
    console.log(`Server is running on http://localhost:${port}`)
    serve({ fetch: app.fetch, port })
}
