import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "shuffle",
    aliases: ["shuf"],
    description: '打亂順序',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        if (!player.queue.size) {
            await msg.channel.send({ content: `隊列當前無任何曲目` });
            return;
        }

        player.queue.shuffle();
        await msg.channel.send({ content: `隊列打亂完畢!` });
    },
} satisfies Command;
