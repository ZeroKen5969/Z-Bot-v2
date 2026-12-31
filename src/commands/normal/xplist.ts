import type Discord from "discord.js";
import { type Command } from "../../core/types";
import levelDao from "../../database/levelDao";
import { hasXbotDb } from "../../database/client";
import ranking from "../../services/ranking";
import tools from "../../utils/tools";

export default {
    name: 'xplist',
    aliases: ["xl"],
    description: '取得經驗排行',
    enabled: hasXbotDb,
    permissions: ["ManageGuild"],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const limit = await ranking.parseLimit(msg, args);
        if (limit == null) return;

        const levels = await levelDao.findAll();
        const members = await msg.guild.members.fetch();

        const ranked = [...members.values()]
            .filter((member) => !member.user.bot && !member.permissions.has("ManageGuild"))
            .map((member) => ({ member, ...(levels.get(member.id) ?? { Level: 0, XP: 0 }) }))
            .sort((x, y) => y.Level - x.Level || y.XP - x.XP)
            .slice(0, limit);

        if (!ranked.length) {
            await msg.channel.send({ content: '查無資料!' });
            return;
        }

        await tools.sendEmbeds(msg, ranked, ":speech_balloon: **經驗排行**", 20, ({ member, Level, XP }, i) => {
            const joined = member.joinedTimestamp ? tools.timeFormat(Date.now() - member.joinedTimestamp, true) : "未知";
            return `\`#${tools.padRank(i + 1, ranked.length)}\` <@${member.id}> 名稱: \`${member.displayName}\` 等級: \`${Level}\` 當前經驗: \`${XP}\` 加入距今: \`${joined}\`\n`;
        });
    },
} satisfies Command;
