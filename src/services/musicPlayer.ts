import type Discord from "discord.js";
import { PlayerState, type KazagumoPlayer, type KazagumoSearchResult } from "kazagumo";

type GuildMessage = Discord.Message<true>;

const VOICE_REQUIRED = `此命令需在語音頻道中使用!`;
const SAME_CHANNEL_REQUIRED = `此命令需和機器人相同頻道才可使用!`;

const END_TIMEOUT = 5 * 1000;

/** 使用者所在的語音頻道, 不在頻道內時回覆原因並回傳 null */
async function requireVoiceChannel(msg: GuildMessage): Promise<string | null> {
    const channelId = msg.member?.voice.channelId;
    if (!channelId) {
        await msg.channel.send({ content: VOICE_REQUIRED });
        return null;
    }

    return channelId;
}

function createPlayer(client: ZClient, msg: GuildMessage, voiceId: string): Promise<KazagumoPlayer> {
    return client.manager.createPlayer({
        guildId: msg.guildId,
        voiceId: voiceId,
        textId: msg.channelId,
    });
}

/** 修正無法直接載入的合輯網址 (list=RD...), 不需修正時為 null */
export function fixMixUrl(query: string): string | null {
    // 以歌名搜尋時不是網址
    if (!URL.canParse(query)) return null;

    const url = new URL(query);
    const list = url.searchParams.get("list");
    if (!list?.startsWith("RD") || url.pathname != "/playlist") return null;

    url.pathname = "/watch";
    url.searchParams.append("v", list.replace(/^RD/, ""));

    return url.href;
}

export default {
    requireVoiceChannel,
    createPlayer,

    /** 取得使用者所在頻道的播放器, 沒有時建立, 無法使用時回覆原因並回傳 null */
    async ensure(client: ZClient, msg: GuildMessage): Promise<KazagumoPlayer | null> {
        const voiceId = await requireVoiceChannel(msg);
        if (!voiceId) return null;

        const player = client.manager.players.get(msg.guildId);
        if (!player) return createPlayer(client, msg, voiceId);

        if (player.state > PlayerState.CONNECTED) {
            await msg.channel.send({ content: `播放器建立中, 請稍後再嘗試!` });
            return null;
        }

        if (voiceId != player.voiceId) {
            await msg.channel.send({ content: SAME_CHANNEL_REQUIRED });
            return null;
        }

        return player;
    },

    /** 取得已建立且與使用者同頻道的播放器, 否則回覆原因並回傳 null */
    async require(client: ZClient, msg: GuildMessage): Promise<KazagumoPlayer | null> {
        const player = client.manager.players.get(msg.guildId);
        if (!player) {
            await msg.channel.send({ content: "尚未建立音樂播放器!" });
            return null;
        }

        const voiceId = await requireVoiceChannel(msg);
        if (!voiceId) return null;

        if (voiceId != player.voiceId) {
            await msg.channel.send({ content: SAME_CHANNEL_REQUIRED });
            return null;
        }

        return player;
    },

    /** 搜尋曲目, 沒有結果時回覆並回傳 null */
    async search(client: ZClient, msg: GuildMessage, query: string): Promise<KazagumoSearchResult | null> {
        const option = { requester: { id: msg.author.id, username: msg.author.username } };

        let result = await client.manager.search(query, option);

        if (!result.tracks.length) {
            const fixedUrl = fixMixUrl(query);
            if (fixedUrl) {
                result = await client.manager.search(fixedUrl, option);
            }
        }

        if (!result.tracks.length) {
            await msg.channel.send({ content: `未發現任何曲目!` });
            return null;
        }

        return result;
    },

    async playIfIdle(player: KazagumoPlayer): Promise<void> {
        if (!player.playing && !player.paused && (player.queue.current || player.queue.size)) {
            await player.play();
        }
    },

    /**
     * 移除目前曲目並播放下一首, 不受循環狀態影響
     *
     * 是否循環是在收到 Lavalink 的結束事件時才判斷, 因此需等到該事件後才能還原循環狀態
     */
    async dropCurrent(client: ZClient, player: KazagumoPlayer): Promise<void> {
        const { loop } = player;

        await new Promise<void>((resolve) => {
            const finish = (ended?: KazagumoPlayer) => {
                if (ended && ended != player) return;

                clearTimeout(timer);
                client.manager.off("playerEnd", finish);
                resolve();
            };
            const timer = setTimeout(finish, END_TIMEOUT);

            client.manager.on("playerEnd", finish);
            player.setLoop("none");
            player.skip();
        });

        player.setLoop(loop);
    },

    /** 播放進度條 */
    createBar({ queue, position }: KazagumoPlayer): string {
        const SIZE = 20;
        const format = (ms: number) => new Date(ms).toISOString().substring(11, 19);
        const draw = (index: number) => `**[${"▬".repeat(index)}🔘${"▬".repeat(SIZE - index - 1)}]**`;

        const current = queue.current;
        if (current?.isStream) return `${draw(0)}\n**${format(position)} / ◉ LIVE**`;
        if (!current?.length) return `${draw(0)}\n**00:00:00 / 00:00:00**`;

        const index = Math.min(Math.floor(position / current.length * SIZE), SIZE - 1);
        return `${draw(index)}\n**${format(position)} / ${format(current.length)}**`;
    },
};
