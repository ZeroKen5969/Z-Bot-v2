import type { KazagumoPlayer } from "kazagumo";
import { logger } from "../core/logger";
import musicDao from "../database/musicDao";

const SAVE_DELAY = 1000; // 合併短時間內的多次變更

const pending = new Map<string, { player: KazagumoPlayer, timer: NodeJS.Timeout }>();
const jobs = new Map<string, Promise<void>>();

/** 同一伺服器的寫入依序執行, 避免較舊的狀態覆蓋較新的 */
function enqueue(guildId: string, job: () => Promise<void>): Promise<void> {
    const current = (jobs.get(guildId) ?? Promise.resolve())
        .then(job)
        .catch((error: unknown) => logger.error(`Music: unable to save the player of guild ${guildId}`, error))
        .finally(() => {
            if (jobs.get(guildId) == current) jobs.delete(guildId);
        });

    jobs.set(guildId, current);
    return current;
}

function cancel(guildId: string): KazagumoPlayer | undefined {
    const item = pending.get(guildId);
    clearTimeout(item?.timer);
    pending.delete(guildId);
    return item?.player;
}

function save(player: KazagumoPlayer): Promise<void> {
    cancel(player.guildId);

    return enqueue(player.guildId, () => musicDao.saveCache({
        guildId: player.guildId,
        voiceChannel: player.voiceId ?? "",
        textChannel: player.textId ?? "",
        tracks: [player.queue.current ?? [], ...player.queue].flat(),
        loop: player.loop,
    }));
}

/** 保存各伺服器的播放狀態, 供重新啟動後還原 */
export default {
    /** 播放狀態有變更時呼叫, 稍後會寫入完整的佇列 */
    schedule(player: KazagumoPlayer): void {
        cancel(player.guildId);
        pending.set(player.guildId, { player, timer: setTimeout(() => void save(player), SAVE_DELAY) });
    },

    remove(guildId: string): Promise<void> {
        cancel(guildId);
        return enqueue(guildId, () => musicDao.removeCache(guildId));
    },

    /** 立即寫入所有尚未保存的變更 */
    async flush(): Promise<void> {
        for (const { player } of [...pending.values()]) {
            void save(player);
        }
        await Promise.all(jobs.values());
    },
};
