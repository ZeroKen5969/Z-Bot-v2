import Discord from "discord.js";
import { handleMessage } from "../core/dispatcher";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.MessageCreate,

    async execute(client: ZClient, message: Discord.Message) {
        await handleMessage(client, message);
    },
} satisfies EventHandler;
