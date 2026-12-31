import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import bankDao from "../../database/bankDao";
import { hasXbotDb } from "../../database/client";
import tools from "../../utils/tools";

export default {
    name: 'userinfo',
    aliases: ["ui"],
    description: '查詢DC帳戶所擁有相關資訊',
    enabled: hasXbotDb,
    permissions: ["ManageGuild"],
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const userId = (args[0] && tools.pickUserId(args[0])) || msg.author.id;
        const { coins, bank, guards } = await bankDao.find(userId, msg.guildId);

        await tools.sendEmbeds(msg, [`錢包: ${coins}`, `銀行: ${bank}`, `免死: ${guards}`], "", 30, (line) => `${line}\n`);
    },
} satisfies Command;
