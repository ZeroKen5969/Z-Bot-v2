import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "stop",
    description: '停止音樂播放器',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        await player.destroy();
        await msg.channel.send({ content: "音樂播放器已停止!" });
    },
} satisfies Command;
