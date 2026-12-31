import { xbotCollection } from "./client";

export interface Level {
    userID: string;
    Level: number;
    XP: number;
}

const profiles = () => xbotCollection<Partial<Level> & { userID: string }>("profilemodels");

export default {
    async findAll(): Promise<Map<string, Level>> {
        const levels = await profiles()
            .find()
            .map((item) => ({ userID: item.userID, Level: item.Level ?? 0, XP: item.XP ?? 0 }))
            .toArray();

        return new Map(levels.map((level) => [level.userID, level]));
    },
};
