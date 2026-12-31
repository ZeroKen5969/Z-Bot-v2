import type { Content } from "@google/genai";
import { discordDb } from "./client";

const HISTORY_LIMIT = 200; // 提供給模型的紀錄數量上限, 避免請求隨時間無限增長

const histories = discordDb.collection<{ userId: string, history?: Content[] }>("ChatHistory");

export default {
    /** 最近的對話紀錄, 由使用者的訊息開始 */
    async getHistory(key: string): Promise<Content[]> {
        const item = await histories.findOne({ userId: key }, { projection: { history: { $slice: -HISTORY_LIMIT } } });
        const history = item?.history ?? [];
        const start = history.findIndex(({ role }) => role == "user");

        return start < 0 ? [] : history.slice(start);
    },

    async addHistory(key: string, contents: Content[]): Promise<void> {
        await histories.updateOne({ userId: key }, { $push: { history: { $each: contents } } }, { upsert: true });
    },

    async clear(key: string): Promise<void> {
        await histories.deleteOne({ userId: key });
    }
};
