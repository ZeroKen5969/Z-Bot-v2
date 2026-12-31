import Discord from "discord.js";
import { config } from "../core/config";
import type { Task } from "../core/types";
import accountDao from "../database/accountDao";
import bankDao from "../database/bankDao";
import dataInfoDao from "../database/dataInfoDao";
import notifier from "../services/notifier";
import { calcWeekRewards } from "../services/weekReward";
import dates from "../utils/dates";

const SATURDAY = 6;
const MIN_INTERVAL_DAYS = 3; // 避免同一週重複發放

export default {
    name: 'weekreward',
    interval: 5 * 60 * 1000,
    enabled: false,

    async execute(client: ZClient) {
        const now = dates.now();
        if (now.day() != SATURDAY) return;

        const lastTime = await dataInfoDao.getLastRewardTime();
        if (now.diff(dates.parse(lastTime), "days") <= MIN_INTERVAL_DAYS) return;

        const accounts = await accountDao.findAll();

        // 先標記為已發放, 中途失敗時寧可少發也不重複發放
        await dataInfoDao.setLastRewardTime(now.valueOf());
        await accountDao.clearWeekScore();

        for (const target of config.notifications.weekReward) {
            const guild = await client.guilds.fetch(target.guild);
            const members = await guild.members.fetch();

            const rewards = calcWeekRewards(accounts.filter(({ userId }) => {
                const member = members.get(userId);
                return member && !member.permissions.has(Discord.PermissionFlagsBits.ManageGuild);
            }));
            const lines: string[] = [];

            for (const { userId, weekScore, place, guards } of rewards) {
                const { guards: before } = await bankDao.find(userId, guild.id);
                await bankDao.incrGuards({ userID: userId, serverID: guild.id }, guards);
                lines.push(`${place}. <@${userId}> 週積分: \`${weekScore}\`, 免死: ${before} -> ${before + guards}`);
            }

            await notifier.send(client, [target], lines.length
                ? { embeds: [new Discord.EmbedBuilder().setTitle(`週排行獎勵`).setDescription(lines.join("\n"))] }
                : { content: '本週無人週積分大於零!' });
        }
    },
} satisfies Task;
