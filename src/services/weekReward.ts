import type { Account } from "../database/accountDao";

const REWARDS = [3, 2, 1]; // 前三名獲得的免死次數

export interface WeekReward {
    userId: string;
    weekScore: number;
    place: number;
    guards: number;
}

/** 依週積分計算名次與獎勵, 同分者名次相同, 並佔用後續名次 */
export function calcWeekRewards(accounts: Account[]): WeekReward[] {
    const ranked = accounts
        .filter(({ weekScore }) => weekScore > 0)
        .sort((x, y) => y.weekScore - x.weekScore);

    return ranked
        .map(({ userId, weekScore }) => {
            const place = ranked.findIndex((account) => account.weekScore == weekScore) + 1;
            return { userId, weekScore, place, guards: REWARDS[place - 1] ?? 0 };
        })
        .filter(({ guards }) => guards > 0);
}
