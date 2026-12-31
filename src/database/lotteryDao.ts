import type { ProfileKey } from "./bankDao";
import { xbotCollection } from "./client";

export type Lottery = Record<string, { number: number }>;

interface LotteryData extends ProfileKey {
    uniqueID: string;
    lottery: Lottery[];
    state: number;
}

const lotteries = () => xbotCollection<LotteryData>("lotterymodels");

export default {
    async add({ userID, serverID }: ProfileKey, lottery: Lottery): Promise<void> {
        await lotteries().updateOne({ userID, serverID, uniqueID: `${serverID}_${userID}` }, {
            $push: { lottery },
            $set: { state: 1 }
        }, { upsert: true });
    },
};
