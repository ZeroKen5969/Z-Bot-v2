import Discord from "discord.js";
import { config } from "../core/config";
import tools from "../utils/tools";

type Keyword = typeof config.autoReply.keywords[number];

function isMatched(rule: Keyword, content: string): boolean {
    const normalize = (text: string) => rule.ignoreCase ? text.toLowerCase() : text;
    const target = normalize(content);

    return rule.keywords.some((keyword) => target[rule.match](normalize(keyword)));
}

export default {
    /** 依順序組合回覆, 相同順序的規則隨機擇一, 順序不連續時停止, 沒有符合時為 null */
    createReply(rules: Keyword[], content: string): string | null {
        const matched = rules.filter((rule) => isMatched(rule, content));
        if (!matched.length) return null;

        const replies: string[] = [];

        for (let order = Math.min(...matched.map((rule) => rule.order)); ; ++order) {
            const candidates = matched.filter((rule) => rule.order == order);
            if (!candidates.length) break;
            replies.push(tools.pickRandom(candidates).reply);
        }

        return replies.join(", ");
    },

    async onMessage(client: ZClient, message: Discord.Message<true>): Promise<void> {
        const mention = message.mentions.has(client.user) &&
            config.autoReply.mentions.find(({ user }) => user == message.author.id);
        if (mention) {
            await message.reply({ content: mention.text });
        }

        const rules = config.autoReply.keywords.filter((rule) =>
            (!rule.toggle || client.toggles.get(rule.toggle)) &&
            (!rule.users || rule.users.includes(message.author.id)));

        const reply = this.createReply(rules, message.content);
        if (reply) {
            await message.reply({ content: reply });
        }
    },

    /** bot 的訊息被特定使用者刪除時的回應 */
    async onDeletedBy(message: Discord.Message<true>, userId: string): Promise<void> {
        const texts = config.autoReply.deletions[userId];
        if (texts) {
            await message.channel.send({ content: `<@${userId}>, ${tools.pickRandom(texts)}` });
        }
    },
};
