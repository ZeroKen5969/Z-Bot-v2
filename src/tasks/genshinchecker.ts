import { getEnv } from "../core/env";
import { logger } from "../core/logger";
import type { Task } from "../core/types";
import genshinDao, { type SignTimes, type StoredCookie } from "../database/genshinDao";
import genshin, { SignCode } from "../services/genshin";
import dates from "../utils/dates";
import tools from "../utils/tools";

async function signUser({ userId, cookie: encrypted }: StoredCookie, key: string): Promise<void> {
    const cookie = tools.decrypt(encrypted, key);
    const last = await genshinDao.getSignTimes(userId);
    const times: SignTimes = {};

    if (!dates.isToday(last.hoyolabLastSign)) {
        const { retcode, message } = await genshin.signCommunity(cookie);
        if (retcode == SignCode.Success || retcode == SignCode.CommunitySigned) {
            times.hoyolabLastSign = Date.now();
        } else {
            logger.warn(`Hoyolab sign failed for ${userId}: ${retcode} ${message}`);
        }
    }

    if (!dates.isToday(last.genshinLastSign)) {
        const { retcode, message } = await genshin.signGame(cookie);
        if (retcode == SignCode.Success || retcode == SignCode.GameSigned) {
            times.genshinLastSign = Date.now();
        } else {
            logger.warn(`Genshin sign failed for ${userId}: ${retcode} ${message}`);
        }
    }

    if (Object.keys(times).length) {
        await genshinDao.updateSignTimes(userId, times);
    }
}

export default {
    name: 'genshinchecker',
    interval: 30 * 60 * 1000,
    enabled: false,

    async execute() {
        const key = getEnv().GENSHIN_COOKIE_KEY;
        if (!key) return;

        for (const stored of await genshinDao.getAllCookies()) {
            try {
                await signUser(stored, key);
            } catch (error) {
                logger.error(`Unable to sign in for ${stored.userId}`, error);
            }
        }
    },
} satisfies Task;
