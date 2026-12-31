import type Discord from "discord.js";
import { type Command } from "../../core/types";
import { config } from "../../core/config";
import accountDao from "../../database/accountDao";
import tools from "../../utils/tools";

const INTERVAL = 1500; // 避免短時間內大量更動身分組

export default {
    name: 'scoreclear',
    aliases: ["sclr"],
    description: '清除所有積分',
    permissions: ["ManageGuild"],

    async execute(client: ZClient, msg: Discord.Message<true>) {
        const roles = config.ranks.map(({ role }) => role);
        const members = await msg.guild.members.fetch();

        for (const member of members.filter(({ roles: { cache } }) => cache.hasAny(...roles)).values()) {
            await member.roles.remove(roles.filter((role) => member.roles.cache.has(role)));
            await tools.sleep(INTERVAL);
        }

        await accountDao.removeAll();
        await msg.channel.send({ content: `清除完畢!` });
    },
} satisfies Command;
