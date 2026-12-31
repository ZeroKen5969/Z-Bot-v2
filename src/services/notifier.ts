import type Discord from "discord.js";
import { logger } from "../core/logger";

export default {
    /** 送出通知至多個頻道, 單一頻道失敗不影響其他頻道 */
    async send(client: ZClient, targets: { channel: string }[], message: Discord.MessageCreateOptions): Promise<void> {
        for (const { channel: channelId } of targets) {
            try {
                const channel = await client.channels.fetch(channelId);
                if (!channel?.isSendable()) throw new Error("Channel is not sendable");
                await channel.send(message);
            } catch (error) {
                logger.error(`Unable to send the notification to channel ${channelId}`, error);
            }
        }
    },
};
