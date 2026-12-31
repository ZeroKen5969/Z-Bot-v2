import Discord from "discord.js";
import auth from "../core/auth";
import type { EventHandler } from "../core/types";
import toggles from "../services/toggles";

export default {
    name: Discord.Events.MessageReactionAdd,

    async execute(client: ZClient, reaction: Discord.MessageReaction | Discord.PartialMessageReaction, user: Discord.User | Discord.PartialUser) {
        const { guildId } = reaction.message;
        if (user.bot || !guildId || !auth.isAllowedGuild(guildId)) return;

        await toggles.onReaction(client, reaction, user.id);
    },
} satisfies EventHandler;
