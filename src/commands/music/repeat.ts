import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";
import musicStore from "../../services/musicStore";

export default {
    name: "repeat",
    aliases: ["loop"],
    example: "loop all",
    description: '重複播放當前歌曲, 加all為重複播放隊列歌曲',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const player = await musicPlayer.require(client, msg);
        if (!player) return;

        const target = args[0] == "all" ? "queue" : "track";
        const loop = player.loop == target ? "none" : target;

        player.setLoop(loop);
        musicStore.schedule(player);

        await msg.channel.send({ content: `${target == "queue" ? "隊列" : "單曲"}循環播放已${loop == "none" ? "關閉" : "開啟"}!` });
    },
} satisfies Command;
