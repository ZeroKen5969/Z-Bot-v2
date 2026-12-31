import Discord from "discord.js";
import type { Command } from "./types";

function toSlashCommand(command: Command): Discord.SlashCommandBuilder | null {
    if (!command.slash) return null;

    const builder = new Discord.SlashCommandBuilder()
        .setName(command.name)
        .setDescription(command.description);

    const isRestricted = [command.permissions, command.users, command.roles].some((list) => list?.length);
    if (isRestricted) {
        const flags = (command.permissions ?? []).reduce((sum, name) => sum | Discord.PermissionFlagsBits[name], 0n);
        builder.setDefaultMemberPermissions(flags);
    }

    for (const param of command.slash.params) {
        const setup = <T extends Discord.ApplicationCommandOptionBase>(option: T) => option
            .setName(param.name)
            .setDescription(param.description ?? param.name)
            .setRequired(param.required ?? true);

        switch (param.type) {
            case Discord.ApplicationCommandOptionType.User:
                builder.addUserOption(setup);
                break;
            case Discord.ApplicationCommandOptionType.Boolean:
                builder.addBooleanOption(setup);
                break;
            default:
                builder.addStringOption(setup);
        }
    }

    return builder;
}

export class CommandRegistry {
    private readonly commands = new Map<string, Command>();
    private readonly aliases = new Map<string, Command>();

    constructor(modules: Command[]) {
        const commands = modules.filter(({ enabled }) => enabled != false);

        for (const command of commands) {
            this.register(this.commands, command.name, command);
        }

        for (const command of commands) {
            for (const alias of command.aliases ?? []) {
                this.register(this.aliases, alias, command);
            }
        }
    }

    private register(target: Map<string, Command>, key: string, command: Command): void {
        const existing = this.find(key);
        if (existing) {
            throw new Error(`Duplicate command name "${key}": ${existing.name}, ${command.name}`);
        }
        target.set(key, command);
    }

    /** 以名稱或別名尋找指令 */
    find(name: string): Command | undefined {
        return this.commands.get(name) ?? this.aliases.get(name);
    }

    all(): Command[] {
        return [...this.commands.values()];
    }

    slashCommands(): Discord.RESTPostAPIChatInputApplicationCommandsJSONBody[] {
        return this.all().flatMap((command) => toSlashCommand(command)?.toJSON() ?? []);
    }
}
