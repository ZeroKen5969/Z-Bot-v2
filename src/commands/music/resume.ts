import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "resume",
    description: '恢復音樂狀態',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        player.pause(false);
        await msg.react("☑️");
    },
} satisfies Command;
