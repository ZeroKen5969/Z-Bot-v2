import Discord from "discord.js";
import { config } from "../core/config";
import { logger } from "../core/logger";

const { channels, hosts, customReplies } = config.contentFilter;

function isBlockedUrl(url: string): boolean {
    if (!URL.canParse(url)) return false;

    const { hostname } = new URL(url);
    return hosts.some((host) => hostname == host || hostname.endsWith(`.${host}`));
}

export default {
    isBlockedUrl,

    /** 刪除指定頻道中含有屏蔽網站圖片的訊息, 回傳是否已刪除 */
    async handle(message: Discord.Message<true>): Promise<boolean> {
        const channelId = message.channel.isThread() ? message.channel.parentId : message.channelId;
        if (!channelId || !channels.includes(channelId)) return false;
        if (message.member?.permissions.has(Discord.PermissionFlagsBits.ManageGuild)) return false;
        if (!message.embeds.some(({ image }) => image && isBlockedUrl(image.url))) return false;

        try {
            await message.delete();
            await message.channel.send({ content: customReplies[message.author.id] ?? "已自動刪除屏蔽訊息!" });
        } catch (error) {
            logger.error("Unable to delete the blocked message", error);
        }

        return true;
    },
};
