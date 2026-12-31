import { discordDb } from "./client";

export interface Account {
    userId: string;
    score: number;
    weekScore: number;
    rank: number; // 目前階級
    status: number; // 已領取獎勵的最高階級
}

const accounts = discordDb.collection<Partial<Account> & { userId: string }>("AccountData");

function normalize(item: Partial<Account> & { userId: string }): Account {
    return {
        userId: item.userId,
        score: item.score ?? 0,
        weekScore: item.weekScore ?? 0,
        rank: item.rank ?? 0,
        status: item.status ?? 0,
    };
}

export default {
    async find(userId: string): Promise<Account> {
        return normalize(await accounts.findOne({ userId }) ?? { userId });
    },

    async findAll(): Promise<Account[]> {
        return accounts.find().map(normalize).toArray();
    },

    async update(account: Account): Promise<void> {
        await accounts.updateOne({ userId: account.userId }, { $set: account }, { upsert: true });
    },

    async removeAll(): Promise<void> {
        await accounts.deleteMany({});
    },

    async clearWeekScore(): Promise<void> {
        await accounts.updateMany({}, { $set: { weekScore: 0 } });
    },
};
