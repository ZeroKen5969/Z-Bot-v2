import { MongoClient, type Collection, type Document } from "mongodb";
import { getEnv } from "../core/env";
import { logger } from "../core/logger";

const env = getEnv();

const mainClient = new MongoClient(`mongodb+srv://${env.DB_USER}:${env.DB_PASS}@${env.DB_HOST}?${env.DB_OPTION}`);
const xbotClient = env.XDB_URI ? new MongoClient(env.XDB_URI) : null;

export const discordDb = mainClient.db("Discord");

/** 是否設定了與另一個 bot 共用的點數資料庫, 沒有時停用相關指令 */
export const hasXbotDb = xbotClient != null;

export function xbotCollection<T extends Document>(name: string): Collection<T> {
    if (!xbotClient) throw new Error("XDB_URI is not set");
    return xbotClient.db("Xbot").collection<T>(name);
}

export async function connectAll(): Promise<void> {
    await Promise.all([
        mainClient.connect(),
        // 只有少數指令需要, 無法連線時不應使整個 bot 停止
        xbotClient?.connect().catch((error: unknown) => logger.error("Shared database is unavailable", error)),
    ]);
}

export async function closeAll(): Promise<void> {
    await Promise.all([mainClient.close(), xbotClient?.close()]);
}
