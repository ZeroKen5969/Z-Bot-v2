import { xbotCollection } from "./client";

export interface Profile {
    userID: string;
    coins: number;
    bank: number;
    guards: number;
}

export interface ProfileKey {
    userID: string;
    serverID: string;
}

const profiles = () => xbotCollection<Partial<Profile> & ProfileKey & { uniqueID: string }>("profilemodels");

function profileFilter({ userID, serverID }: ProfileKey) {
    return { userID, serverID, uniqueID: `${serverID}_${userID}` };
}

export default {
    async find(userID: string, serverID: string): Promise<Profile> {
        const item = await profiles().findOne({ userID, serverID });

        return {
            userID,
            coins: item?.coins ?? 0,
            bank: item?.bank ?? 0,
            guards: item?.guards ?? 0,
        };
    },

    async incrGuards(key: ProfileKey, amount: number): Promise<void> {
        await profiles().updateOne(profileFilter(key), { $inc: { guards: amount } }, { upsert: true });
    },

    async incrCoins(key: ProfileKey, amount: number): Promise<void> {
        await profiles().updateOne(profileFilter(key), { $inc: { coins: amount } }, { upsert: true });
    },

    /** 餘額足夠時扣款, 回傳是否成功, 檢查與扣款為單一操作以避免重複花費 */
    async spendCoins(key: ProfileKey, amount: number): Promise<boolean> {
        const result = await profiles().updateOne(
            { ...profileFilter(key), coins: { $gte: amount } },
            { $inc: { coins: -amount } });
        return result.modifiedCount > 0;
    },

    async findByMaxGuards(serverID: string, max: number): Promise<{ userID: string, guards: number }[]> {
        return profiles()
            .find({ serverID, guards: { $lte: max } })
            .map((item) => ({ userID: item.userID, guards: item.guards ?? 0 }))
            .toArray();
    },
};
