import type Discord from "discord.js";
import { type Command } from "../../core/types";
import bankDao from "../../database/bankDao";
import { hasXbotDb } from "../../database/client";
import lotteryDao, { type Lottery } from "../../database/lotteryDao";
import lottery from "../../services/lottery";
import tools from "../../utils/tools";

const PRICE = 1000;
const MainTags = ["one", "two", "three", "four", "five"];

function formatNumbers(numbers: number[]): string {
    return numbers.map((number, i) => `\`${i + 1}號: ${number}\`\n`).join("");
}

export default {
    name: 'buylottery',
    aliases: ["buylotto", "buylto"],
    description: '購買樂透',
    enabled: hasXbotDb,
    hide: true,
    delete: true,

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const buyer = { userID: msg.author.id, serverID: msg.guildId };

        if (!await bankDao.spendCoins(buyer, PRICE)) {
            await msg.channel.send({ content: `沒有足夠金額!` });
            return;
        }

        const main = lottery.draw(MainTags.length, 1, 35);
        const [second] = lottery.draw(1, 1, 10);
        const ticket: Lottery = { second: { number: second } };
        MainTags.forEach((tag, i) => ticket[tag] = { number: main[i] });

        try {
            await lotteryDao.add(buyer, ticket);
        } catch (error) {
            await bankDao.incrCoins(buyer, PRICE); // 未取得彩券時退款
            throw error;
        }

        const lines = ["`第一區:`", formatNumbers(main), "`第二區:`", formatNumbers([second])];
        await tools.sendEmbeds(msg, lines, `彩券`, 30, (line) => `${line}\n`);
    },
} satisfies Command;
