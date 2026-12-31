import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import tools from "../../utils/tools";

const MAX_DELETE_AMOUNT = 100; // Discord 單次刪除的數量上限
const MAX_AMOUNT = 1000;
const INTERVAL = 2000;

export default {
    name: 'clear',
    aliases: ["clr"],
    example: "clear 50",
    description: '清除頻道聊天紀錄',
    permissions: ["ManageMessages"],
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>, args: string[]) {
        const amount = Number(args[0] ?? MAX_DELETE_AMOUNT);

        if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) {
            await msg.channel.send({ content: `參數需是 1~${MAX_AMOUNT} 的數字!` });
            return;
        }

        await msg.delete();

        for (let remain = amount; remain > 0; remain -= MAX_DELETE_AMOUNT) {
            await tools.sleep(INTERVAL);

            // 超過 14 天的訊息無法批次刪除, 會自動略過
            const deleted = await msg.channel.bulkDelete(Math.min(remain, MAX_DELETE_AMOUNT), true);
            if (!deleted.size) break;
        }
    },
} satisfies Command;
