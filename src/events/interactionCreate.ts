import Discord from "discord.js";
import { handleInteraction } from "../core/dispatcher";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.InteractionCreate,

    async execute(client: ZClient, interaction: Discord.Interaction) {
        await handleInteraction(client, interaction);
    },
} satisfies EventHandler;
