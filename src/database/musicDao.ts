import { KazagumoTrack } from "kazagumo";
import type { Track } from "shoukaku";
import { discordDb } from "./client";

export type LoopStatus = "queue" | "none" | "track";

/** 只保留還原曲目所需的資料 */
interface StoredTrack {
    raw: Track;
    requester: { id: string, username: string } | null;
}

interface MusicCache {
    guildId: string;
    voiceChannel: string;
    textChannel: string;
    musics?: StoredTrack[];
    repeatStatus?: LoopStatus;
}

export interface PlayerState {
    guildId: string;
    voiceChannel: string;
    textChannel: string;
    tracks: KazagumoTrack[];
    loop: LoopStatus;
}

const caches = discordDb.collection<MusicCache>("MusicCache");
const playlists = discordDb.collection<{ dcId: string, musics?: StoredTrack[] }>("PlayerMusicData");

export function serializeTrack(track: KazagumoTrack): StoredTrack {
    const requester = track.requester as StoredTrack["requester"] | undefined;

    return {
        raw: track.getRaw()._raw,
        requester: requester ? { id: requester.id, username: requester.username } : null,
    };
}

/** 舊資料存有完整的 KazagumoTrack 欄位, 同樣包含 raw 與 requester */
export function restoreTracks(tracks: StoredTrack[] | undefined): KazagumoTrack[] {
    return (tracks ?? [])
        .filter((track) => track?.raw?.info)
        .map(({ raw, requester }) => new KazagumoTrack(raw, requester));
}

export default {
    async loadCaches(): Promise<PlayerState[]> {
        return caches
            .find()
            .map((item) => ({
                guildId: item.guildId,
                voiceChannel: item.voiceChannel,
                textChannel: item.textChannel,
                tracks: restoreTracks(item.musics),
                loop: item.repeatStatus ?? "none",
            }))
            .toArray();
    },

    async saveCache({ guildId, voiceChannel, textChannel, tracks, loop }: PlayerState): Promise<void> {
        await caches.updateOne({ guildId }, {
            $set: { voiceChannel, textChannel, musics: tracks.map(serializeTrack), repeatStatus: loop }
        }, { upsert: true });
    },

    async removeCache(guildId: string): Promise<void> {
        await caches.deleteOne({ guildId });
    },

    async savePlaylist(userId: string, tracks: KazagumoTrack[]): Promise<void> {
        await playlists.updateOne({ dcId: userId }, { $set: { musics: tracks.map(serializeTrack) } }, { upsert: true });
    },

    async loadPlaylist(userId: string): Promise<KazagumoTrack[]> {
        const item = await playlists.findOne({ dcId: userId });
        return restoreTracks(item?.musics);
    },
};
