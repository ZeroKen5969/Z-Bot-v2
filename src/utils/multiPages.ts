import Discord from "discord.js";
import { logger } from "../core/logger";

const PREV = '⬅️';
const STOP = "⏹️";
const NEXT = '➡️';
const BUTTONS = [PREV, STOP, NEXT];

/** 送出第一頁, 並以表情翻頁, 只有原使用者可以操作 */
export default async function sendPages(msg: InteractionMessage, pages: Discord.EmbedBuilder[], time: number): Promise<void> {
    const message = await msg.channel!.send({ embeds: [pages[0]] });
    if (pages.length < 2) return;

    const collector = message.createReactionCollector({
        time,
        filter: (reaction, user) => user.id == msg.author.id && BUTTONS.includes(reaction.emoji.name ?? ""),
    });
    let index = 0;

    async function turnPage(emoji: string | null, reaction: Discord.MessageReaction, userId: string): Promise<void> {
        if (emoji == STOP) {
            collector.stop();
            return;
        }

        index = (index + (emoji == NEXT ? 1 : -1) + pages.length) % pages.length;
        await message.edit({ embeds: [pages[index]] });
        await reaction.users.remove(userId);
    }

    collector.on('collect', (reaction, user) => {
        turnPage(reaction.emoji.name, reaction, user.id).catch((error: unknown) => logger.warn("Unable to turn the page", error));
    });
    collector.on('end', () => {
        message.reactions.removeAll().catch((error: unknown) => logger.warn("Unable to clear page buttons", error));
    });

    for (const button of BUTTONS) {
        if (collector.ended) return;
        await message.react(button);
    }
}
