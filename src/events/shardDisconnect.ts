import Discord from "discord.js";
import { logger } from "../core/logger";
import type { EventHandler } from "../core/types";

export default {
    name: Discord.Events.ShardDisconnect,

    // eslint-disable-next-line @typescript-eslint/require-await
    async execute(_: ZClient, event: { code: number }, shardId: number) {
        logger.error(`Shard ${shardId} disconnected: ${event.code}`);
    },
} satisfies EventHandler;
