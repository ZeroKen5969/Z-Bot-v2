import Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";
import tools from "../../utils/tools";

export default {
    name: "nowplaying",
    aliases: ["np"],
    description: '獲取目前播放歌曲',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const player = client.manager.players.get(msg.guildId);
        const track = player?.queue.current;
        if (!track) {
            await msg.channel.send({ content: `當前沒有任何歌曲正在播放...` });
            return;
        }

        const requester = track.requester as { id: string, username: string } | null;
        const member = requester && await tools.getGuildMember(msg.guild, requester.id);
        const iconURL = member?.displayAvatarURL();

        const embed = new Discord.EmbedBuilder()
            .setAuthor({ name: `當前播放歌曲:`, iconURL })
            .setThumbnail(track.thumbnail ?? null)
            .setURL(track.uri ?? null)
            .setTitle(`${player.playing ? `▶` : `⏸`} **${track.title}**`)
            .addFields([
                { name: `歌曲長度: `, value: `\`${track.isStream ? "LIVE" : tools.timeFormat(track.length ?? 0)}\``, inline: true },
                { name: `上傳者: `, value: `\`${track.author ?? "未知"}\``, inline: true },
                { name: `經過時間: `, value: musicPlayer.createBar(player), inline: false }
            ]);
        if (requester) {
            embed.setFooter({ text: requester.username, iconURL });
        }

        await msg.channel.send({ embeds: [embed] });
    },
} satisfies Command;
