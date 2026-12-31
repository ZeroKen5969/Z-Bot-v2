import type Discord from "discord.js";
import { type Command } from "../../core/types";
import ranking from "../../services/ranking";

export default {
    name: 'ranklist',
    aliases: ["rl"],
    description: '取得分數排行',

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        await ranking.sendRanking(msg, args, "score", ":trophy: **積分排行**");
    },
} satisfies Command;
