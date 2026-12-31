import { discordDb } from "./client";

// 整個 collection 只有一筆資料, 各功能使用不同欄位
const dataInfos = discordDb.collection<{ lastRewardTime?: number }>("DataInfo");

export default {
    async getLastRewardTime(): Promise<number> {
        const item = await dataInfos.findOne({}, { projection: { lastRewardTime: 1 } });
        return item?.lastRewardTime ?? 0;
    },

    async setLastRewardTime(time: number): Promise<void> {
        await dataInfos.updateOne({}, { $set: { lastRewardTime: time } }, { upsert: true });
    },
};
