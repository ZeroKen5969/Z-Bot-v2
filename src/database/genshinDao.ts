import { discordDb } from "./client";

export interface StoredCookie {
    userId: string;
    cookie: string; // 已加密
    uids: string[];
}

export interface SignTimes {
    hoyolabLastSign?: number;
    genshinLastSign?: number;
}

const cookies = discordDb.collection<StoredCookie>("GenshinCookie");
const accounts = discordDb.collection<SignTimes & { userId: string }>("GenshinAccount");

export default {
    async setCookie(userId: string, cookie: string, uids: string[]): Promise<void> {
        await cookies.updateOne({ userId }, { $set: { cookie, uids } }, { upsert: true });
    },

    async getAllCookies(): Promise<StoredCookie[]> {
        return cookies
            .find()
            .map(({ userId, cookie, uids }) => ({ userId, cookie, uids: uids ?? [] }))
            .toArray();
    },

    async getSignTimes(userId: string): Promise<Required<SignTimes>> {
        const item = await accounts.findOne({ userId });

        return {
            hoyolabLastSign: item?.hoyolabLastSign ?? 0,
            genshinLastSign: item?.genshinLastSign ?? 0,
        };
    },

    async updateSignTimes(userId: string, times: SignTimes): Promise<void> {
        await accounts.updateOne({ userId }, { $set: times }, { upsert: true });
    },
};
