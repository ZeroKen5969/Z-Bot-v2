import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "skip",
    aliases: ["s"],
    description: '跳過當前歌曲',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        const track = player.queue.current;
        if (!track) {
            await msg.channel.send({ content: `無任何歌曲可跳過!` });
            return;
        }

        player.skip();
        await msg.channel.send({ content: `成功跳過當前歌曲! \`(${track.title})\`` });
    },
} satisfies Command;
