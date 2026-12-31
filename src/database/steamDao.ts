import { discordDb } from "./client";

export interface FreeDetail {
    appid: string;
    lastUpdatedTime: number;
    isFree: boolean;
}

const details = discordDb.collection<FreeDetail>("SteamFree");

export default {
    async update(appids: string[], freeIds: Set<string>): Promise<void> {
        if (!appids.length) return;

        const lastUpdatedTime = Date.now();
        await details.bulkWrite(appids.map((appid) => ({
            updateOne: {
                filter: { appid },
                update: { $set: { lastUpdatedTime, isFree: freeIds.has(appid) } },
                upsert: true
            }
        })));
    },

    async findAll(): Promise<Map<string, FreeDetail>> {
        const items = await details.find().toArray();
        return new Map(items.map((item) => [item.appid, item]));
    },
};
