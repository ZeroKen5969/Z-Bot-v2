import Discord from "discord.js";
import { logger } from "../core/logger";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.ShardError,

    // eslint-disable-next-line @typescript-eslint/require-await
    async execute(_: ZClient, error: Error, shardId: number) {
        logger.error(`Shard ${shardId} error`, error);
    },
} satisfies EventHandler;
