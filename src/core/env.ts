import { z } from "zod";

const flag = z.enum(["true", "false"]).default("false").transform((value) => value == "true");

const schema = z.object({
    BOT_TOKEN: z.string().min(1),
    BOT_PREFIX: z.string().min(1),

    DB_USER: z.string().min(1),
    DB_PASS: z.string().min(1),
    DB_HOST: z.string().min(1),
    DB_OPTION: z.string().default(""),

    LAVALINK_URL: z.string().default("127.0.0.1:8080"),
    LAVALINK_PASSWORD: z.string().min(1),

    // 未提供時停用對應功能
    XDB_URI: z.string().startsWith("mongodb").optional(),
    GEMINI_SECRET: z.string().optional(),
    GENSHIN_COOKIE_KEY: z.string().refine((key) => Buffer.byteLength(key) == 32, "must be exactly 32 bytes").optional(),

    BOT_CONFIG: z.string().default("private/bot.json"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    DEV_MODE: flag, // 本機開發用: 不執行排程, 也不更改 bot 狀態
});

export type Env = z.infer<typeof schema>;

/** 檢查環境變數, 有缺漏時一次列出全部問題 (不含數值, 避免機密寫入紀錄) */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
    // .env 中留空的項目視同未設定
    const values = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
    const result = schema.safeParse(values);

    if (!result.success) {
        const problems = result.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`);
        throw new Error(`Invalid environment variables:\n${problems.join("\n")}`);
    }

    return result.data;
}

let cached: Env | undefined;

/** 已驗證的環境變數, 第一次使用時才讀取 */
export function getEnv(): Env {
    return cached ??= parseEnv(process.env);
}
