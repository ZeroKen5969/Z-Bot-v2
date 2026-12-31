import type Discord from "discord.js";
import { CommandCategory, type Command } from "../../core/types";
import { config } from "../../core/config";
import systemInfo from "../../services/systemInfo";
import tools from "../../utils/tools";

export default {
    name: 'processstatus',
    aliases: ["ps"],
    description: '取得程序分析資料',
    users: config.owners,
    type: [CommandCategory.Universal],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const { total, usage, free } = systemInfo.getMemoryInfo();
        const processes = await systemInfo.getProcesses();

        const lines = [
            "**使用量**",
            "```",
            `總共: ${total.amount}MB`,
            `使用: ${usage.amount}MB - ${usage.percent}%`,
            `剩餘: ${free.amount}MB - ${free.percent}%`,
            "```",
            "**使用量排名**",
            "```",
            ...processes.map(({ name, pid, amount, percent }, i) => `${i + 1}. 使用量: ${amount}MB 百分比: ${percent}% PID: ${pid} 名稱: ${name}`),
            "```",
        ];

        await tools.sendEmbeds(msg, lines, `📊**記憶體分析**`, 30, (line) => `${line}\n`);
    },
} satisfies Command;
