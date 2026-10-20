import { serve } from "@hono/node-server"
import ScribblePubBot, { type Action, type ChatAddressedTrigger } from "@scribble-pub/bot-sdk"
import { Hono } from "hono"
import { handle } from "hono/aws-lambda"
import { placeDice } from "./dice.js"

const BOT_TOKEN = process.env.BOT_TOKEN

if (!BOT_TOKEN) {
    throw new Error("BOT_TOKEN environment variable is not set")
}

const bot = new ScribblePubBot({ token: BOT_TOKEN, baseUrl: process.env.BASE_URL })

type Command = (trigger: ChatAddressedTrigger, args: string[]) => Action[]

/** Called by the first word after the bot's tag, e.g. `@GameManagerBot dice`. */
const commands: Record<string, Command> = {
    dice: placeDice,
}

bot.on("chat.addressed", (trigger) => {
    const [name = "", ...args] = trigger.text
        .replace(/^\s*@\S+\s*/, "")
        .trim()
        .split(/\s+/)
    const command = commands[name.toLowerCase()]
    if (command) {
        return command(trigger, args)
    }
    return [
        {
            type: "chat.addMessage",
            text: `I know these commands: ${Object.keys(commands).join(", ")}.`,
            replyTo: { messageId: trigger.messageId },
        },
    ]
})

const app = new Hono()

app.post("/webhook", (c) => bot.handleHook(c.req.raw))

export const handler = handle(app)

if (process.env.NODE_ENV === "development") {
    const port = Number(process.env.PORT ?? 3006)
    console.log(`Server is running on http://localhost:${port}`)
    serve({ fetch: app.fetch, port })
}
