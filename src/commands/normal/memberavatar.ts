import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import sendImage from "../../utils/sendImage";
import tools from "../../utils/tools";

export default {
    name: 'memberavatar',
    aliases: ["memavt"],
    description: '查看成員頭像',
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const userId = (args[0] && tools.pickUserId(args[0])) || msg.author.id;
        const member = await tools.getGuildMember(msg.guild, userId);
        const imageUrl = member?.displayAvatarURL({ size: 4096 });

        await sendImage(msg, imageUrl);
    },
} satisfies Command;
