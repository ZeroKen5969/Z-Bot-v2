import Discord from "discord.js";
import { config } from "../core/config";
import accountDao from "../database/accountDao";
import tools from "../utils/tools";

type GuildMessage = Discord.Message<true>;

export default {
    /** 分數對應的階級 */
    rankOf(score: number): number {
        return Math.max(config.ranks.findLastIndex((rank) => score >= rank.score), 0);
    },

    /** 升上新階級時可獲得的免死次數, 最高階級額外多兩次 */
    guardReward(rank: number, claimedRank: number): number {
        if (rank <= claimedRank) return 0;
        return rank - claimedRank + (rank == config.ranks.length - 1 ? 2 : 0);
    },

    /** 將成員的階級身分組更新為指定階級 */
    async syncRole(member: Discord.GuildMember, rank: number): Promise<void> {
        const outdated = config.ranks.map(({ role }) => role)
            .filter((role, i) => i != rank && member.roles.cache.has(role));

        if (outdated.length) {
            await member.roles.remove(outdated);
        }
        if (!member.roles.cache.has(config.ranks[rank].role)) {
            await member.roles.add(config.ranks[rank].role);
        }
    },

    /** 解析排行顯示數量, 未提供時為無限, 格式錯誤時回覆原因並回傳 null */
    async parseLimit(msg: GuildMessage, args: string[]): Promise<number | null> {
        if (args.length < 1) return Infinity;

        if (!/^\d+$/.test(args[0])) {
            await msg.channel.send({ content: '數量需是數字!' });
            return null;
        }

        return Number(args[0]);
    },

    /** 解析「標記成員 分數」參數, 失敗時回覆原因並回傳 null */
    async parseMemberScore(msg: GuildMessage, args: string[]): Promise<{ member: Discord.GuildMember, score: number } | null> {
        if (args.length < 2) {
            await msg.channel.send({ content: '參數需至少二個!' });
            return null;
        }

        const id = tools.pickUserId(args[0]);
        if (!id) {
            await msg.channel.send({ content: '需提供標記名稱!' });
            return null;
        }

        const score = Number(args[1]);
        if (!/^-?\d+$/.test(args[1]) || !Number.isSafeInteger(score)) {
            await msg.channel.send({ content: '分數需是數字!' });
            return null;
        }

        const member = await tools.getGuildMember(msg.guild, id);
        if (!member) {
            await msg.channel.send({ content: '成員不在群裡!' });
            return null;
        }

        return { member, score };
    },

    /** 依指定分數欄位顯示排行, 不列入管理員 */
    async sendRanking(msg: GuildMessage, args: string[], field: "score" | "weekScore", title: string): Promise<void> {
        const limit = await this.parseLimit(msg, args);
        if (limit == null) return;

        const accounts = await accountDao.findAll();
        const members = await msg.guild.members.fetch();

        const ranked = accounts
            .filter(({ userId }) => {
                const member = members.get(userId);
                return member && !member.permissions.has(Discord.PermissionFlagsBits.ManageGuild);
            })
            .sort((x, y) => y[field] - x[field])
            .slice(0, limit);

        if (!ranked.length) {
            await msg.channel.send({ content: '查無資料!' });
            return;
        }

        await tools.sendEmbeds(msg, ranked, title, 30, (account, i) => {
            const rankName = (config.ranks[account.rank] ?? config.ranks[0]).name;
            return `#${tools.padRank(i + 1, ranked.length)} | <@${account.userId}> 分數: \`${account[field]}\`, 階級: \`${rankName}\`\n`;
        });
    },
};
