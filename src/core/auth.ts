import Discord from "discord.js";
import { config } from "./config";
import { CommandCategory, type Command, type PermissionTable } from "./types";

type Actor = Discord.GuildMember | Discord.User;

/** 取出成員擁有的權限中最寬鬆的設定, 皆不符合時使用 Default */
function resolveByPermission<T>(
    member: Discord.GuildMember | null,
    table: PermissionTable<T>,
    isLooser: (value: T, current: T) => boolean): T | undefined {

    const { Default: defaultValue, ...permissions } = table;
    const matched = Object.entries(permissions)
        .filter(([name]) => member?.permissions.has(Discord.PermissionFlagsBits[name as Discord.PermissionsString]))
        .map(([, value]) => value);

    if (!matched.length) return defaultValue;
    return matched.reduce((current, value) => isLooser(value, current) ? value : current);
}

export default {
    isOwner(userId: string): boolean {
        return config.owners.includes(userId);
    },

    isAllowedGuild(guildId: string): boolean {
        return config.guilds.allowed.includes(guildId);
    },

    isSlashGuild(guildId: string): boolean {
        return config.guilds.slash.includes(guildId);
    },

    /** 只開放音樂功能的伺服器, 僅能使用音樂與通用指令 */
    isAllowedInGuild(guildId: string, command: Command): boolean {
        if (!config.guilds.musicOnly.includes(guildId)) return true;
        return !!command.type?.some((type) => type == CommandCategory.Music || type == CommandCategory.Universal);
    },

    /** 符合任一權限 / 身分組 / 使用者即可使用, 皆未設定時不限制 */
    canUse(actor: Actor, command: Command): boolean {
        const { permissions = [], roles = [], users = [] } = command;

        if (!permissions.length && !roles.length && !users.length) return true;
        if (users.includes(actor.id)) return true;
        if (!("roles" in actor)) return false;

        return permissions.some((name) => actor.permissions.has(Discord.PermissionFlagsBits[name])) ||
            roles.some((role) => actor.roles.cache.has(role));
    },

    /** 指令的冷卻時間 (毫秒) */
    cooldownOf(member: Discord.GuildMember | null, { cooldown }: Command): number {
        if (cooldown == undefined || typeof cooldown == "number") return cooldown ?? 0;
        return resolveByPermission(member, cooldown, (value, current) => value < current) ?? 0;
    },

    /** 指令是否可於該頻道使用, 空清單代表不限制 */
    isAllowedChannel(member: Discord.GuildMember | null, channelId: string, { channels }: Command): boolean {
        if (!channels) return true;

        const allowed = Array.isArray(channels)
            ? channels
            : resolveByPermission(member, channels, (value, current) => value.length < current.length) ?? [];

        return !allowed.length || allowed.includes(channelId);
    },
};
