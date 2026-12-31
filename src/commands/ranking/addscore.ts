import type Discord from "discord.js";
import { type Command } from "../../core/types";
import { config } from "../../core/config";
import accountDao from "../../database/accountDao";
import bankDao from "../../database/bankDao";
import { hasXbotDb } from "../../database/client";
import ranking from "../../services/ranking";
import tools from "../../utils/tools";

export default {
    name: 'addscore',
    aliases: ["as"],
    example: "addscore @成員 20",
    description: '增加使用者分數',
    permissions: ["ManageGuild"],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const target = await ranking.parseMemberScore(msg, args);
        if (!target) return;

        const { member } = target;
        const before = await accountDao.find(member.id);
        const score = Math.max(before.score + target.score, 0);
        const weekScore = Math.max(before.weekScore + target.score, 0);
        const rank = ranking.rankOf(score);
        const reward = ranking.guardReward(rank, before.status);

        await accountDao.update({ userId: member.id, score, weekScore, rank, status: Math.max(rank, before.status) });
        await ranking.syncRole(member, rank);

        const lines = [`<@${member.id}>`];

        if (rank != before.rank) {
            lines.push(`${config.ranks[before.rank].name} -> ${config.ranks[rank].name}`);
        }

        if (reward > 0 && hasXbotDb) {
            const { guards } = await bankDao.find(member.id, msg.guildId);
            await bankDao.incrGuards({ userID: member.id, serverID: msg.guildId }, reward);
            lines.push(`免死: ${guards} -> ${guards + reward}`);
        }

        lines.push(
            `積分: ${before.score} -> ${score}`,
            `週積分: ${before.weekScore} -> ${weekScore}`,
            `\n目前分數: ${score}, 階級: ${config.ranks[rank].name}`);

        await tools.sendEmbeds(msg, lines, "", 30, (line) => `${line}\n`);
    },
} satisfies Command;
