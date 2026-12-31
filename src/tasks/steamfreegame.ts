import { config } from "../core/config";
import type { Task } from "../core/types";
import steamDao from "../database/steamDao";
import notifier from "../services/notifier";
import steam from "../services/steam";

const INTERVAL = 3 * 60 * 60 * 1000;

export default {
    name: 'steamfreegame',
    interval: INTERVAL,
    enabled: false,

    async execute(client: ZClient) {
        const cache = await steamDao.findAll();

        // steam api 有限制速率, 每批查詢後即保存, 服務中斷時最多只會失去一批資料
        for await (const { checked, free } of steam.findFreeGames(cache, INTERVAL)) {
            await steamDao.update(checked, new Set(free));

            // 通知過的免費遊戲不再通知
            for (const appid of free.filter((id) => !cache.get(id)?.isFree)) {
                await notifier.send(client, config.notifications.steamFreeGame, {
                    content: `免費活動進行中!\n${steam.getStoreUrl(appid)}`
                });
            }
        }
    },
} satisfies Task;
