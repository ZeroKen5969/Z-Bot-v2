import Discord from "discord.js";
import { logger } from "../core/logger";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.ShardReady,

    // eslint-disable-next-line @typescript-eslint/require-await
    async execute(_: ZClient, shardId: number) {
        logger.info(`Shard ${shardId} ready`);
    },
} satisfies EventHandler;
