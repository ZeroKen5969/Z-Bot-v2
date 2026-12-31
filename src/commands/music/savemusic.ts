import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicDao from "../../database/musicDao";

export default {
    name: "savemusic",
    description: '保存音樂',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = client.manager.players.get(msg.guildId);
        const tracks = player ? [player.queue.current ?? [], ...player.queue].flat() : [];

        // 避免以空的清單覆蓋先前保存的歌單
        if (!tracks.length) {
            await msg.channel.send({ content: `當前沒有可保存的歌曲!` });
            return;
        }

        await musicDao.savePlaylist(msg.author.id, tracks);
        await msg.channel.send({ content: `保存歌單成功!` });
    },
} satisfies Command;
