import Discord from "discord.js";
import auth from "../../core/auth";
import { CategoryNames, CommandCategory, type Command } from "../../core/types";
import tools from "../../utils/tools";

const MENU_TIMEOUT = 60 * 1000;

/** 顯示類別選單, 逾時未選擇時為 null */
async function pickCategory(msg: InteractionMessage): Promise<CommandCategory | null> {
    const menu = new Discord.StringSelectMenuBuilder()
        .setCustomId("help-category")
        .setPlaceholder("選擇一個類別")
        .addOptions(Object.values(CommandCategory).map((category) => ({ label: CategoryNames[category], value: category })));

    const message = await msg.channel!.send({
        content: "**選擇一個類別**",
        components: [new Discord.ActionRowBuilder<Discord.StringSelectMenuBuilder>().addComponents(menu)],
    });

    try {
        const selection = await message.awaitMessageComponent({
            componentType: Discord.ComponentType.StringSelect,
            filter: (interaction) => interaction.user.id == msg.author.id,
            time: MENU_TIMEOUT,
        });
        await selection.deferUpdate();
        return selection.values[0] as CommandCategory;
    } catch {
        return null; // 逾時
    } finally {
        await message.delete();
    }
}

function describe(prefix: string, { name, aliases = [], description, example }: Command): string {
    return [
        `- ${[name, ...aliases].join(", ")}`,
        `\`${description}\``,
        ...(example ? [`__ex: ${prefix}${example}__`] : []),
        "\n",
    ].join("\n");
}

export default {
    name: 'help',
    aliases: ["h"],
    description: '取得命令說明',
    type: [CommandCategory.Universal],
    slash: {
        params: [],
    },
    delete: true,

    async execute(client: ZClient, msg: InteractionMessage) {
        const category = await pickCategory(msg);
        if (!category) return;

        const commands = client.commands.all().filter((command) =>
            !command.hide && !command.slashOnly &&
            (category == CommandCategory.All || command.type?.includes(category)) &&
            auth.isAllowedInGuild(msg.guildId, command) &&
            auth.canUse(msg.member ?? msg.author, command));

        if (!commands.length) {
            await msg.channel!.send({ content: '查無資料!' });
            return;
        }

        await tools.sendEmbeds(msg, commands, ":spy: 指令說明", 15, (command) => describe(client.prefix, command));
    },
} satisfies Command;
