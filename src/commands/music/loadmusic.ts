import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicDao from "../../database/musicDao";
import musicPlayer from "../../services/musicPlayer";
import musicStore from "../../services/musicStore";
import tools from "../../utils/tools";

export default {
    name: "loadmusic",
    description: '載入音樂清單',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const tracks = await musicDao.loadPlaylist(msg.author.id);
        if (!tracks.length) {
            await msg.channel.send({ content: `未發現已儲存的播放清單!` });
            return;
        }

        const player = await musicPlayer.ensure(client, msg);
        if (!player) return;

        const isPlaying = !!player.queue.current;

        player.queue.clear();
        player.queue.add([...tracks]); // add 會改動傳入的陣列

        if (isPlaying) {
            await musicPlayer.dropCurrent(client, player);
        }

        player.setLoop("queue");
        musicStore.schedule(player);
        await musicPlayer.playIfIdle(player);

        const total = tracks.reduce((sum, track) => sum + (track.length ?? 0), 0);
        await msg.channel.send({ content: `成功載入\`${tracks.length}\`首歌曲至隊列 \`(${tools.timeFormat(total)})\`` });
    },
} satisfies Command;
