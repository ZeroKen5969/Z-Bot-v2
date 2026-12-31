import type Discord from "discord.js";
import { type Command } from "../../core/types";
import accountDao from "../../database/accountDao";
import ranking from "../../services/ranking";
import tools from "../../utils/tools";

export default {
    name: 'addweekscore',
    aliases: ["aws"],
    example: "addweekscore @成員 20",
    description: '增加使用者週積分',
    permissions: ["ManageGuild"],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const target = await ranking.parseMemberScore(msg, args);
        if (!target) return;

        const account = await accountDao.find(target.member.id);
        const weekScore = Math.max(account.weekScore + target.score, 0);

        await accountDao.update({ ...account, weekScore });

        const lines = [`<@${account.userId}>`, `\n週積分: ${account.weekScore} -> ${weekScore}`];
        await tools.sendEmbeds(msg, lines, "", 30, (line) => `${line}\n`);
    },
} satisfies Command;
