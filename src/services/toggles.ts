import Discord from "discord.js";
import { config } from "../core/config";
import { logger } from "../core/logger";

const ON = "⭕";
const OFF = "❌";

export default {
    /** 從各開關訊息的內容還原目前狀態, 並加上可點選的表情 */
    async restore(client: ZClient): Promise<void> {
        for (const toggle of config.toggles) {
            try {
                const channel = await client.channels.fetch(toggle.channel);
                if (!channel?.isTextBased()) continue;

                const message = await channel.messages.fetch(toggle.message);
                client.toggles.set(toggle.name, message.content.includes(ON));

                await message.react(ON);
                await message.react(OFF);
            } catch (error) {
                logger.warn(`Unable to restore toggle: ${toggle.name}`, error);
            }
        }
    },

    async onReaction(client: ZClient, reaction: Discord.MessageReaction | Discord.PartialMessageReaction, userId: string): Promise<void> {
        const toggle = config.toggles.find(({ message }) => message == reaction.message.id);
        const emoji = reaction.emoji.name;
        if (!toggle || (emoji != ON && emoji != OFF)) return;

        const isOn = emoji == ON;
        client.toggles.set(toggle.name, isOn);

        await reaction.users.remove(userId);
        await reaction.message.edit({ content: `\`${toggle.name}\` 狀態: ${isOn ? "開" : "關"}(${emoji})` });
    },
};
