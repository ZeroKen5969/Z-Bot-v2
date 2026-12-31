import { Kazagumo, Plugins, type KazagumoPlayer } from "kazagumo";
import { Connectors } from "shoukaku";
import { getEnv } from "../core/env";
import { logger } from "../core/logger";
import musicDao, { type PlayerState } from "../database/musicDao";
import musicPlayer from "./musicPlayer";
import musicStore from "./musicStore";

/** 執行不需等待的工作, 失敗時記錄 */
function run(label: string, job: Promise<unknown>): void {
    job.catch((error: unknown) => logger.error(`Music: ${label} failed`, error));
}

async function notify(client: ZClient, player: KazagumoPlayer, content: string): Promise<void> {
    const channel = player.textId ? client.channels.cache.get(player.textId) : null;
    if (channel?.isSendable()) {
        await channel.send({ content });
    }
}

async function restorePlayer(client: ZClient, cache: PlayerState): Promise<void> {
    // 節點重新連線時播放器仍存在, 不可重複加入曲目
    if (client.manager.players.has(cache.guildId)) return;

    // 伺服器可能只是暫時無法連線, 保留資料待下次還原
    const guild = client.guilds.cache.get(cache.guildId);
    if (!guild?.available) return;

    if (!guild.channels.cache.has(cache.voiceChannel) || !cache.tracks.length) {
        await musicStore.remove(cache.guildId);
        return;
    }

    const player = await client.manager.createPlayer({
        guildId: cache.guildId,
        voiceId: cache.voiceChannel,
        textId: cache.textChannel,
    });

    player.queue.add(cache.tracks);
    player.setLoop(cache.loop);
    await musicPlayer.playIfIdle(player);
}

/** 還原上次關閉前的播放狀態 */
async function restorePlayers(client: ZClient): Promise<void> {
    for (const cache of await musicDao.loadCaches()) {
        try {
            await restorePlayer(client, cache);
        } catch (error) {
            logger.error(`Music: unable to restore the player of guild ${cache.guildId}`, error);
        }
    }
}

export function createMusicManager(client: ZClient): Kazagumo {
    const env = getEnv();

    const manager = new Kazagumo({
        defaultSearchEngine: "youtube",
        send(guildId, payload) {
            client.guilds.cache.get(guildId)?.shard.send(payload);
        },
        plugins: [new Plugins.PlayerMoved(client)]
    }, new Connectors.DiscordJS(client), [{
        name: "main",
        url: env.LAVALINK_URL,
        auth: env.LAVALINK_PASSWORD,
    }], {
        reconnectTries: Infinity,
        reconnectInterval: 5,
        resume: true,
        resumeTimeout: 60,
    });

    manager.shoukaku
        .on("ready", (name, isResumed) => {
            logger.info(`Lavalink ${name} ready, resumed: ${isResumed}`);
            run("restore", restorePlayers(client));
        })
        .on("reconnecting", (name, triesLeft) => logger.warn(`Lavalink ${name} reconnecting, tries left: ${triesLeft}`))
        .on("close", (name, code, reason) => logger.warn(`Lavalink ${name} closed: ${code} ${reason}`))
        .on("disconnect", (name, count) => logger.warn(`Lavalink ${name} disconnected, players: ${count}`))
        .on("error", (name, error) => logger.error(`Lavalink ${name} error`, error));

    manager
        .on("playerStart", (player) => musicStore.schedule(player))
        .on("queueUpdate", (player) => musicStore.schedule(player))
        .on("playerDestroy", (player) => void musicStore.remove(player.guildId))
        .on("playerStuck", (player) => {
            const title = player.queue.current?.title ?? "未知曲目";
            player.skip();
            run("notify", notify(client, player, `播放 \`${title}\` 時發生問題!`));
        })
        .on("playerResolveError", (_, track, message) => logger.error(`Music: unable to resolve ${track.title}: ${message}`))
        .on("playerException", (_, data) => logger.error("Music: track exception", data.exception))
        .on("playerEmpty", (player) => {
            run("finish", (async () => {
                await notify(client, player, "所有曲目已播放完畢...");
                await player.destroy();
            })());
        })
        .on("playerMoved", (player, _, { newChannelId }) => {
            if (newChannelId) {
                player.voiceId = newChannelId;
                musicStore.schedule(player);
            } else {
                run("leave", player.destroy());
            }
        });

    return manager;
}
