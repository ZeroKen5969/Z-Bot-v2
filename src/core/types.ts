import type Discord from "discord.js";

export enum CommandCategory {
    All = "all",
    Music = "music",
    Genshin = "genshin",
    Wwm = "wwm",
    Universal = "universal"
}

export const CategoryNames: Record<CommandCategory, string> = {
    [CommandCategory.All]: "全部指令",
    [CommandCategory.Music]: "音樂指令",
    [CommandCategory.Genshin]: "原神指令",
    [CommandCategory.Wwm]: "燕雲指令",
    [CommandCategory.Universal]: "通用指令",
};

type PermissionName = Discord.PermissionsString;

/** 依權限給予不同設定, 皆不符合時使用 Default */
export type PermissionTable<T> = Partial<Record<PermissionName | "Default", T>>;

interface SlashParam {
    name: string;
    description?: string;
    type?: Discord.ApplicationCommandOptionType;
    required?: boolean;
}

interface SlashOption {
    params: SlashParam[];
    ephemeral?: boolean;
}

export interface Command {
    name: string;
    description: string;
    aliases?: string[];
    example?: string;
    type?: CommandCategory[];

    // 符合任一權限 / 身分組 / 使用者即可使用, 皆未設定時不限制
    permissions?: PermissionName[];
    roles?: string[];
    users?: string[];

    cooldown?: number | PermissionTable<number>;
    channels?: string[] | PermissionTable<string[]>;

    enabled?: boolean; // 預設為啟用
    slash?: SlashOption;
    slashOnly?: boolean;
    dm?: boolean; // 可於私訊使用
    bot?: boolean; // 可由其他 bot 觸發
    hide?: boolean; // 不顯示於 help
    delete?: boolean; // 執行前刪除使用者的訊息

    execute(client: ZClient, message: Discord.Message | InteractionMessage, args: string[]): Promise<void>;
}

export interface EventHandler {
    name: string;
    once?: boolean;
    // 參數依事件而定, 由各檔案自行宣告
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    execute(client: ZClient, ...args: any[]): Promise<void>;
}

export interface Task {
    name: string;
    interval: number;
    enabled?: boolean;
    execute(client: ZClient): Promise<void>;
}
