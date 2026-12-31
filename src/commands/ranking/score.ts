import type Discord from "discord.js";
import { type Command } from "../../core/types";
import { config } from "../../core/config";
import accountDao from "../../database/accountDao";
import ranking from "../../services/ranking";
import tools from "../../utils/tools";

export default {
    name: 'score',
    description: '查詢目前積分',

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const canQueryOthers = msg.member?.permissions.has("ManageGuild");
        const target = canQueryOthers && args[0] ? tools.pickUserId(args[0]) : null;

        const { userId, score } = await accountDao.find(target ?? msg.author.id);
        await msg.channel.send({ content: `<@${userId}> 目前分數: ${score}, 階級: ${config.ranks[ranking.rankOf(score)].name}` });
    },
} satisfies Command;
