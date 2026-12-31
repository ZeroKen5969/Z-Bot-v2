import { config } from "../core/config";
import { request } from "../core/http";
import { logger } from "../core/logger";
import type { Task } from "../core/types";

/** 定期連線以避免免費主機進入休眠 */
export default {
    name: 'keeprender',
    interval: 5 * 60 * 1000,

    async execute() {
        for (const url of config.keepAliveUrls) {
            try {
                const response = await request(url, { timeout: 60 * 1000 });
                await response.body?.cancel();
            } catch (error) {
                logger.warn(`Keep alive failed: ${url}`, error);
            }
        }
    },
} satisfies Task;
