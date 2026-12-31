import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import sendImage from "../../utils/sendImage";
import tools from "../../utils/tools";

export default {
    name: 'memberbanner',
    aliases: ["membanner"],
    description: '查看成員橫幅',
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const userId = (args[0] && tools.pickUserId(args[0])) || msg.author.id;
        const member = await msg.guild.members.fetch({ user: userId, force: true }); // 橫幅需重新查詢才會取得
        const imageUrl = member.displayBannerURL({ size: 4096 });

        await sendImage(msg, imageUrl);
    },
} satisfies Command;
