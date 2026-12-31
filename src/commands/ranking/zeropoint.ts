import type Discord from "discord.js";
import { type Command } from "../../core/types";
import { config } from "../../core/config";
import bankDao from "../../database/bankDao";
import { hasXbotDb } from "../../database/client";
import tools from "../../utils/tools";

export default {
    name: 'zeropoint',
    aliases: ["zpt"],
    description: '獲取點數零以下的成員',
    enabled: hasXbotDb,
    permissions: ["ManageGuild"],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const profiles = await bankDao.findByMaxGuards(msg.guildId, 0);
        const members = await msg.guild.members.fetch();
        const targets = profiles.filter(({ userID }) => members.get(userID)?.roles.cache.has(config.nonMemberRole));

        if (!targets.length) {
            await msg.channel.send({ content: `查無資料!` });
            return;
        }

        await tools.sendEmbeds(msg, targets, `🔎 可剔除成員`, 10, ({ userID, guards }, i) => `${i + 1}. <@${userID}> ${guards}點\n\n`);
    },
} satisfies Command;
