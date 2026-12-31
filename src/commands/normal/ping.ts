import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";

export default {
    name: 'ping',
    description: '查詢延遲度',
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const reply = await msg.channel.send({ content: 'Ping...' });
        await reply.edit({ content: `Ping: ${reply.createdTimestamp - msg.createdTimestamp}ms | Websocket: ${client.ws.ping}ms` });
    },
} satisfies Command;
