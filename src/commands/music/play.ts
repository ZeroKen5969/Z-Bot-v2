import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";
import tools from "../../utils/tools";

export default {
    name: "play",
    aliases: ["p"],
    description: '播放音樂',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        if (args.length < 1) {
            await msg.channel.send({ content: `需提供網址或歌名!` });
            return;
        }

        const player = await musicPlayer.ensure(client, msg);
        if (!player) return;

        const result = await musicPlayer.search(client, msg, args.join(" "));
        if (!result) return;

        const isPlaylist = result.type == "PLAYLIST";
        const tracks = isPlaylist ? result.tracks : result.tracks.slice(0, 1);

        player.queue.add([...tracks]); // add 會改動傳入的陣列

        if (isPlaylist) {
            const total = tracks.reduce((sum, track) => sum + (track.length ?? 0), 0);
            await msg.channel.send({ content: `成功加入\`${tracks.length}\`首歌曲至隊列 \`(${tools.timeFormat(total)})\`` });
        } else {
            await msg.channel.send({ content: `🎶 已將曲目 \`[${player.queue.size}](${tracks[0].title})\` 加入隊列` });
        }

        await musicPlayer.playIfIdle(player);
    },
} satisfies Command;
