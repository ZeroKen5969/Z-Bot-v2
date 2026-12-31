import type Discord from "discord.js";
import { type Command } from "../../core/types";
import ranking from "../../services/ranking";

export default {
    name: 'weekranklist',
    aliases: ["wrl"],
    description: '取得週分數排行',

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        await ranking.sendRanking(msg, args, "weekScore", ":trophy: **週積分排行**");
    },
} satisfies Command;
