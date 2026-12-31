import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "clearqueue",
    aliases: ["cq"],
    description: '清空隊列',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        player.queue.clear();
        await msg.channel.send({ content: "已清空當前隊列!" });
    },
} satisfies Command;
