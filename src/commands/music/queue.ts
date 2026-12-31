import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import sendPages from "../../utils/multiPages";
import tools from "../../utils/tools";

export default {
    name: "queue",
    aliases: ["q"],
    description: '獲取播放隊列',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = client.manager.players.get(msg.guildId);
        if (!player?.queue.size) {
            await msg.channel.send({ content: `隊列當前無任何曲目` });
            return;
        }

        const pages = tools.createEmbeds(msg, [...player.queue], "🎶 **隊列清單**", 15, (track, i) => {
            const length = track.isStream ? `LIVE` : tools.timeFormat(track.length ?? 0);
            const requester = track.requester as { id: string } | null;
            return `\`${i + 1}.\` \`${track.title}\` - \`${length}\`${requester ? ` - <@${requester.id}>` : ""}\n\n`;
        });

        await sendPages(msg, pages, 120 * 1000);
    },
} satisfies Command;
