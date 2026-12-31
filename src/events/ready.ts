import Discord from "discord.js";
import { config } from "../core/config";
import { getEnv } from "../core/env";
import { logger } from "../core/logger";
import { reportReady } from "../core/readiness";
import type { EventHandler } from "../core/types";
import toggles from "../services/toggles";

export default {
    name: Discord.Events.ClientReady,
    once: true,

    async execute(client: ZClient) {
        logger.info(`Logged in as ${client.user.tag}`);
        reportReady();

        await client.rest.put(Discord.Routes.applicationCommands(client.user.id), { body: client.commands.slashCommands() });
        await toggles.restore(client);

        if (config.presence && !getEnv().DEV_MODE) {
            client.user.setPresence({
                activities: [{ name: config.presence, type: Discord.ActivityType.Custom }],
                status: Discord.PresenceUpdateStatus.Online,
            });
        }
    },
} satisfies EventHandler;
