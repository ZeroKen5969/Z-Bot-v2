import Discord from "discord.js";
import { config } from "../../core/config";
import { CommandCategory, type Command } from "../../core/types";
import { scoreGuess, validateGuess } from "../../services/guessGame";
import tools from "../../utils/tools";

const DIGITS = "0123456789";
const MIN_LENGTH = 2;
const DEFAULT_LENGTH = 4;
const GIVE_UP = "mybad";
const IDLE_TIMEOUT = 5 * 60 * 1000;

const ErrorTexts = {
    format: "輸入錯誤!不包含數字以外字元",
    length: "輸入錯誤!字元數量有誤",
    duplicate: "輸入錯誤!不可重複",
};

const playing = new Set<string>();

async function play(message: Discord.Message<true>, length: number): Promise<void> {
    const { channel, author } = message;
    const answer = tools.shuffle([...DIGITS]).slice(0, length).join("");

    await channel.send({ content: `請輸入${length}個字元,包含0~9` });

    for (let steps = 0; ;) {
        const replies = await channel.awaitMessages({ filter: (reply) => reply.author.id == author.id, max: 1, time: IDLE_TIMEOUT });
        const guess = replies.first()?.content;

        if (guess == undefined) {
            await channel.send({ content: `<@${author.id}>,超過${IDLE_TIMEOUT / 60 / 1000}分鐘未輸入,自動結束` });
            return;
        }

        if (guess == GIVE_UP) {
            await channel.send({ content: `<@${author.id}>,放棄, 答案是 \`${answer}\`` });
            return;
        }

        const error = validateGuess(guess, length);
        if (error) {
            await channel.send({ content: ErrorTexts[error] });
            continue;
        }

        ++steps;

        const { a, b } = scoreGuess(answer, guess);
        const embed = new Discord.EmbedBuilder()
            .setTitle("guess")
            .setColor("Random")
            .setTimestamp()
            .setFooter({ text: author.displayName, iconURL: author.displayAvatarURL() });

        if (a == length) {
            await channel.send({ embeds: [embed.setDescription("**YOUWIN!!**").addFields({ name: "使用步數", value: `${steps}` })] });
            return;
        }

        await channel.send({ embeds: [embed.setDescription(`\`${a}\`A\`${b}\`B\n**請繼續輸入!**\n輸入\`${GIVE_UP}\`結束遊戲`)] });
    }
}

export default {
    name: "ab",
    example: "ab 4",
    description: '猜數字遊戲 (1A2B)',
    channels: config.guessGameChannels,
    type: [CommandCategory.Universal],

    async execute(client: ZClient, message: Discord.Message<true>, args: string[]) {
        const length = Number(args[0] ?? DEFAULT_LENGTH);

        if (!Number.isInteger(length) || length < MIN_LENGTH || length > DIGITS.length) {
            await message.channel.send({ content: `請輸入 ${MIN_LENGTH}~${DIGITS.length} 的數字` });
            return;
        }

        const key = `${message.channelId}_${message.author.id}`;
        if (playing.has(key)) {
            await message.channel.send({ content: "目前的遊戲尚未結束!" });
            return;
        }

        playing.add(key);
        try {
            await play(message, length);
        } finally {
            playing.delete(key);
        }
    },
} satisfies Command;
