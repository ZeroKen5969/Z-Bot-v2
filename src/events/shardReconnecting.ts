import Discord from "discord.js";
import { logger } from "../core/logger";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.ShardReconnecting,

    // eslint-disable-next-line @typescript-eslint/require-await
    async execute(_: ZClient, shardId: number) {
        logger.warn(`Shard ${shardId} reconnecting`);
    },
} satisfies EventHandler;
