import Discord from "discord.js";
import aiChat from "../services/aiChat";
import autoReply from "../services/autoReply";
import contentFilter from "../services/contentFilter";
import auth from "./auth";
import { logger } from "./logger";
import type { Command } from "./types";

const ERROR_TEXT = "指令執行時發生錯誤, 請稍後再試...";

/** 執行指令, 失敗時記錄並告知使用者, 不會拋出例外 */
export async function runCommand(client: ZClient, command: Command, message: InteractionMessage, args: string[]): Promise<void> {
    try {
        await command.execute(client, message, args);
    } catch (error) {
        logger.error(`Command failed: ${command.name}, user ${message.author.id}`, error);
        await replyError(message);
    }
}

async function replyError(message: InteractionMessage): Promise<void> {
    try {
        if (message instanceof Discord.BaseInteraction) {
            await message.editReply({ content: ERROR_TEXT });
        } else {
            await message.channel.send({ content: ERROR_TEXT });
        }
    } catch (error) {
        logger.warn("Unable to report the command error to the user", error);
    }
}

/** 拆解一行訊息中的指令與參數, 非指令時為 null */
export function parseLine(prefix: string, line: string): { name: string, args: string[] } | null {
    if (!line.startsWith(prefix)) return null;

    const [name, ...args] = line.slice(prefix.length).trimEnd().split(/\s+/);
    return name ? { name, args } : null;
}

/** 使用者目前是否可在此執行指令 */
function isRunnable(message: Discord.Message, command: Command): boolean {
    if (command.slashOnly) return false;
    if (message.author.bot && !command.bot) return false;

    if (!message.inGuild()) {
        return !!command.dm && auth.canUse(message.author, command);
    }

    return !!message.member &&
        auth.isAllowedInGuild(message.guildId, command) &&
        auth.isAllowedChannel(message.member, message.channelId, command) &&
        auth.canUse(message.member, command);
}

/** 執行訊息中的所有指令 (每行一個), 回傳是否有執行 */
async function runCommands(client: ZClient, message: Discord.Message): Promise<boolean> {
    let isExecuted = false;
    let isDeleted = false;

    for (const line of message.content.trim().split("\n")) {
        const parsed = parseLine(client.prefix, line);
        const command = parsed && client.commands.find(parsed.name);
        if (!command || !isRunnable(message, command)) continue;

        if (command.delete && !isDeleted && message.deletable) {
            await message.delete();
            isDeleted = true;
        }

        const remaining = client.cooldowns.remaining(message.author.id, command.name);
        if (remaining > 0) {
            if (message.channel.isSendable()) {
                await message.channel.send({ content: `冷卻尚餘 \`${remaining / 1000}\` 秒` });
            }
            continue;
        }

        isExecuted = true;
        client.cooldowns.start(message.author.id, command.name, auth.cooldownOf(message.member, command));

        // 不等待結果, 避免互動時間較長的指令 (例如遊戲) 擋住同訊息的其他指令
        void runCommand(client, command, message as Discord.Message<true>, parsed.args);
    }

    return isExecuted;
}

export async function handleMessage(client: ZClient, message: Discord.Message): Promise<void> {
    if (message.webhookId) return;
    if (message.inGuild() && !auth.isAllowedGuild(message.guildId)) return;

    if (message.inGuild() && await contentFilter.handle(message)) return;
    if (await runCommands(client, message)) return;
    if (message.author.bot) return;
    if (await aiChat.handle(client, message)) return;

    if (message.inGuild()) {
        await autoReply.onMessage(client, message);
    }
}

export async function handleInteraction(client: ZClient, interaction: Discord.Interaction): Promise<void> {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.find(interaction.commandName);
    if (!command?.slash) return;

    // 斜線指令在所有伺服器都看得到, 不回覆時 Discord 只會顯示「應用程式未回應」
    const refuse = (content: string) => interaction.reply({ content, flags: Discord.MessageFlags.Ephemeral });

    if (interaction.guildId && (!interaction.inCachedGuild() || !auth.isSlashGuild(interaction.guildId))) {
        await refuse("此伺服器未開放使用指令!");
        return;
    }

    if (!interaction.guildId && !command.dm) {
        await refuse("此指令無法在私訊使用!");
        return;
    }

    if (!auth.canUse(interaction.inCachedGuild() ? interaction.member : interaction.user, command)) {
        await refuse("無權限使用此指令!");
        return;
    }

    const args = interaction.options.data.map((option) => option.user?.toString() ?? String(option.value));

    await interaction.deferReply({ flags: command.slash.ephemeral ? Discord.MessageFlags.Ephemeral : undefined });
    if (command.delete) {
        await interaction.deleteReply();
    }

    // 讓文字指令與斜線指令能共用同一份實作
    const message = Object.assign(interaction, { author: interaction.user }) as ZChatInputCommandInteraction;
    await runCommand(client, command, message, args);
}
