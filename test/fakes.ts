import { EventEmitter } from "events";
import Discord from "discord.js";
import { KazagumoPlayer, KazagumoTrack, type Kazagumo } from "kazagumo";
import type { Player, Track } from "shoukaku";

export const USER = "100000000000000001";
export const OTHER = "100000000000000002";

export interface Sent { content?: string, embeds?: Discord.EmbedBuilder[] }

interface MessageOption {
    content?: string;
    userId?: string;
    voiceId?: string | null;
    permissions?: string[];
}

/** 只實作測試會用到的部分, 送出的訊息會記錄於 sent */
export function fakeMessage({ content = "", userId = USER, voiceId = "v1", permissions = [] }: MessageOption = {}) {
    const sent: Sent[] = [];
    const deleted: string[] = [];
    const channel = {
        id: "c1",
        isThread: () => false,
        isSendable: () => true,
        async send(message: Sent) {
            sent.push(message);
            return { edit: async (edited: Sent) => void sent.push(edited) };
        },
        awaitMessages: async () => new Discord.Collection(),
    };
    const member = {
        id: userId,
        voice: { channelId: voiceId },
        permissions: { has: (name: bigint | string) => permissions.some((p) => p == name || Discord.PermissionFlagsBits[p as "ManageGuild"] == name) },
        roles: { cache: new Map() },
        displayAvatarURL: () => "https://example.com/a.png",
    };
    const message = {
        content, channel, member, sent, deleted,
        channelId: "c1",
        guildId: "100000000000000011", // config/bot.example.json 內允許的伺服器
        webhookId: null,
        deletable: true,
        embeds: [],
        mentions: { has: () => false },
        reference: null,
        author: { id: userId, username: "user", tag: "user", bot: false, displayAvatarURL: () => "https://example.com/a.png" },
        inGuild: () => true,
        async delete() { deleted.push("message"); },
        async reply(reply: Sent) { sent.push(reply); },
        async react(emoji: string) { sent.push({ content: emoji }); },
    };

    return message as unknown as Discord.Message<true> & { sent: Sent[], deleted: string[] };
}

export function createTrack(title: string): KazagumoTrack {
    const raw = {
        encoded: title,
        info: { identifier: title, title, author: "author", length: 60000, isSeekable: true, isStream: false, position: 0, uri: `https://example.com/${title}`, sourceName: "youtube" },
        pluginInfo: {},
    } as unknown as Track;

    return new KazagumoTrack(raw, { id: USER, username: "user" });
}

/** 使用真正的 KazagumoPlayer, 只替換與 Lavalink 的連線, played 為依序播放的曲目 */
export function createMusicClient() {
    const played: string[] = [];
    const players = new Map<string, KazagumoPlayer>();
    const manager = Object.assign(new EventEmitter(), {
        players,
        KazagumoOptions: {},
        shoukaku: { leaveVoiceChannel: async () => undefined },
        searches: [] as string[],
        results: [] as { type: string, tracks: KazagumoTrack[] }[],
        async search(query: string) {
            this.searches.push(query);
            return this.results.shift() ?? { type: "SEARCH", tracks: [] };
        },
        async createPlayer({ guildId, voiceId, textId }: { guildId: string, voiceId: string, textId: string }) {
            const connection = Object.assign(new EventEmitter(), {
                node: { name: "test" },
                position: 0,
                async playTrack({ track }: { track: { encoded: string } }) {
                    played.push(track.encoded);
                    connection.emit("start");
                },
                // 如同 Lavalink, 結束事件會在之後才送達
                stopTrack: () => void setImmediate(() => connection.emit("end", { reason: "stopped" })),
                clean: () => undefined,
                destroy: async () => undefined,
            });
            const player = new KazagumoPlayer(manager as unknown as Kazagumo, connection as unknown as Player, { guildId, voiceId, textId, volume: 100, deaf: true }, {});
            player.disconnect = () => player;
            player.state = 1;
            players.set(guildId, player);
            return player;
        },
    });

    return { client: { manager } as unknown as ZClient, manager, played };
}
