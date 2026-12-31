import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "remove",
    aliases: ["rm"],
    example: "rm 2",
    description: '移除歌曲, 可加參數指定移除的歌曲位置',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        // 未指定位置時移除目前播放的歌曲
        if (args.length < 1) {
            const current = player.queue.current;
            if (!current) {
                await msg.channel.send({ content: `無任何歌曲可移除!` });
                return;
            }

            await musicPlayer.dropCurrent(client, player);
            await msg.channel.send({ content: `成功移除當前歌曲! \`(${current.title})\`` });
            return;
        }

        const position = Number(args[0]);
        const track = Number.isInteger(position) ? player.queue[position - 1] : undefined;
        if (!track) {
            await msg.channel.send({ content: `移除位置不正確!` });
            return;
        }

        player.queue.remove(position - 1);
        await msg.channel.send({ content: `成功移除歌曲! \`[${position}](${track.title})\`` });
    },
} satisfies Command;
