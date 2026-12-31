import fs from "fs";
import path from "path";
import { z } from "zod";
import { logger } from "./logger";

const snowflake = z.string().regex(/^\d{17,20}$/, "must be a Discord ID");
const channelRef = z.strictObject({ guild: snowflake, channel: snowflake });

const schema = z.strictObject({
    owners: z.array(snowflake).min(1),

    guilds: z.strictObject({
        allowed: z.array(snowflake),
        slash: z.array(snowflake),
        musicOnly: z.array(snowflake),
    }),

    presence: z.string().optional(),

    ai: z.strictObject({
        model: z.string(),
        persona: z.array(z.string()).min(1), // 人設, 每個項目為一行
        directMessageUsers: z.array(snowflake), // 可私訊聊天的使用者
    }),

    notifications: z.strictObject({
        weekReward: z.array(channelRef),
        steamFreeGame: z.array(channelRef),
    }),

    // 依分數由低到高排列
    ranks: z.array(z.strictObject({ name: z.string(), score: z.number().int().min(0), role: snowflake })).min(1)
        .refine((ranks) => ranks[0].score == 0 && ranks.every((rank, i) => i == 0 || rank.score > ranks[i - 1].score),
            "must start from score 0 and be in ascending order"),
    nonMemberRole: snowflake,

    // 以表情開關的功能, 狀態顯示於該訊息
    toggles: z.array(z.strictObject({ name: z.string(), channel: snowflake, message: snowflake })),

    autoReply: z.strictObject({
        mentions: z.array(z.strictObject({ user: snowflake, text: z.string() })),
        deletions: z.record(snowflake, z.array(z.string()).min(1)),
        keywords: z.array(z.strictObject({
            keywords: z.array(z.string().min(1)).min(1),
            match: z.enum(["includes", "startsWith"]),
            ignoreCase: z.boolean().default(false),
            toggle: z.string().optional(), // 對應 toggles 的名稱, 關閉時不回覆
            users: z.array(snowflake).optional(),
            reply: z.string(),
            order: z.number().int(),
        })),
    }),

    contentFilter: z.strictObject({
        channels: z.array(snowflake),
        hosts: z.array(z.string()),
        customReplies: z.record(snowflake, z.string()), // 特定發送者使用的回覆
    }),
    guessGameChannels: z.array(snowflake),
    keepAliveUrls: z.array(z.url()),

    loveCard: z.strictObject({
        users: z.array(snowflake),
        from: snowflake,
        to: snowflake,
        title: z.string(),
        text: z.tuple([z.string(), z.string(), z.string()]),
        date: z.iso.date(),
        // 檔案路徑, 沒有授權可公開的素材請放在 private
        titleFont: z.string(),
        captionFont: z.string(),
        background: z.string(),
    }).optional(), // 未提供時停用卡片功能
});

export type BotConfig = z.infer<typeof schema>;

type UnknownKeys = Extract<z.core.$ZodIssue, { code: "unrecognized_keys" }>;

function withoutKeys(data: unknown, issues: UnknownKeys[]): unknown {
    const copy = structuredClone(data);

    for (const { path: parents, keys } of issues) {
        const target = parents.reduce<unknown>((value, key) => (value as Record<PropertyKey, unknown>)[key], copy);
        for (const key of keys) delete (target as Record<string, unknown>)[key];
    }

    return copy;
}

/** 檢查設定, 不認識的項目只警告並忽略, 因此新功能的設定可以比程式先更新 */
export function parseConfig(data: unknown): BotConfig {
    const result = schema.safeParse(data);
    if (result.success) return result.data;

    const { issues } = result.error;
    const unknown = issues.filter((issue): issue is UnknownKeys => issue.code == "unrecognized_keys");

    if (unknown.length < issues.length) {
        throw new Error(`Invalid bot config:\n${z.prettifyError(result.error)}`);
    }

    logger.warn(`Ignored unknown settings: ${unknown.flatMap(({ path: parents, keys }) => keys.map((key) => [...parents, key].join("."))).join(", ")}`);
    return parseConfig(withoutKeys(data, unknown));
}

export const config: BotConfig = parseConfig(
    JSON.parse(fs.readFileSync(path.resolve(process.env.BOT_CONFIG || "private/bot.json"), "utf8")));
