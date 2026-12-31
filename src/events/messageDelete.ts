import Discord from "discord.js";
import auth from "../core/auth";
import type { EventHandler } from "../core/types";
import autoReply from "../services/autoReply";

const LOG_MAX_AGE = 10 * 1000;

export default {
    name: Discord.Events.MessageDelete,

    async execute(client: ZClient, message: Discord.Message | Discord.PartialMessage) {
        // 只關心 bot 自己的訊息被誰刪除
        if (message.partial || !message.inGuild() || !auth.isAllowedGuild(message.guildId)) return;
        if (message.author.id != client.user.id) return;

        const logs = await message.guild.fetchAuditLogs({ limit: 6, type: Discord.AuditLogEvent.MessageDelete });
        const entry = logs.entries.find(({ targetId, extra, createdTimestamp }) =>
            targetId == client.user.id &&
            extra.channel.id == message.channelId &&
            Date.now() - createdTimestamp < LOG_MAX_AGE);

        if (entry?.executorId && entry.executorId != client.user.id) {
            await autoReply.onDeletedBy(message, entry.executorId);
        }
    },
} satisfies EventHandler;
