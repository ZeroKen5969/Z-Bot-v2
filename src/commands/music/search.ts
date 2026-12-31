import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";
import tools from "../../utils/tools";

const MAX_RESULTS = 10;
const CANCEL = "-1";

export default {
    name: "search",
    aliases: ["sch"],
    description: '搜尋音樂',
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

        const tracks = result.tracks.slice(0, MAX_RESULTS);
        const [listMessage] = await tools.sendEmbeds(msg, tracks, "🔎 **搜尋清單**", MAX_RESULTS, (track, i) => {
            const length = track.isStream ? `LIVE` : tools.timeFormat(track.length ?? 0);
            return `\`${i + 1}.\` \`${track.title}\` - \`${length}\`\n\n`;
        });

        const replies = await msg.channel.awaitMessages({
            filter: ({ author, content }) => author.id == msg.author.id &&
                (content == CANCEL || /^\d+$/.test(content) && !!tracks[Number(content) - 1]),
            max: 1,
            time: 120 * 1000,
        });

        const track = tracks[Number(replies.first()?.content) - 1];
        if (!track) {
            await listMessage.edit({ content: `終止搜尋...`, embeds: [] });
            return;
        }

        player.queue.add(track);
        await msg.channel.send({ content: `🎶 已將曲目 \`${track.title}\` 加入隊列` });
        await musicPlayer.playIfIdle(player);
    },
} satisfies Command;
