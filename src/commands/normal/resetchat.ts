import { config } from "../../core/config";
import { CommandCategory, type Command } from "../../core/types";
import aiChat from "../../services/aiChat";

export default {
    name: 'resetchat',
    description: '重設聊天紀錄',
    users: config.ai.directMessageUsers,
    type: [CommandCategory.Universal],
    slash: {
        params: [],
        ephemeral: true,
    },
    slashOnly: true,
    dm: true,

    async execute(client: ZClient, msg: ZChatInputCommandInteraction) {
        await aiChat.reset(msg.author.id);
        await msg.editReply({ content: "已重設聊天紀錄!" });
    },
} satisfies Command;
