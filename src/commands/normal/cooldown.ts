import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import tools from "../../utils/tools";

export default {
    name: 'cooldown',
    aliases: ["cd"],
    example: "cooldown @成員 指令名稱",
    description: '重設成員指令冷卻時間',
    permissions: ["ManageGuild"],
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        if (args.length < 2) {
            await msg.channel.send({ content: '參數需至少二個!' });
            return;
        }

        const userId = tools.pickUserId(args[0]);
        if (!userId) {
            await msg.channel.send({ content: '需提供標記名稱!' });
            return;
        }

        const command = client.commands.find(args[1]);
        const isReset = !!command && client.cooldowns.reset(userId, command.name);

        await msg.channel.send({ content: isReset ? '重設成功!' : '重設失敗!' });
    },
} satisfies Command;
