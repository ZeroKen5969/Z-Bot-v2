import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import musicPlayer from "../../services/musicPlayer";

export default {
    name: "join",
    description: '使機器人加入目前語音頻道',
    type: [CommandCategory.Music],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const voiceId = await musicPlayer.requireVoiceChannel(msg);
        if (!voiceId) return;

        const player = client.manager.players.get(msg.guildId);

        if (!player) {
            await musicPlayer.createPlayer(client, msg, voiceId);
        } else if (player.voiceId != voiceId) {
            player.setVoiceChannel(voiceId);
        }
    },
} satisfies Command;
