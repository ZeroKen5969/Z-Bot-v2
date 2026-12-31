import crypto from "crypto";
import Discord from "discord.js";
import moment from "moment-timezone";

type LineFormatter<T> = (data: T, index: number) => string;

const CIPHER_VERSION = "v2";

/** 每 num 筆資料合併成一段文字 */
function chunkText<T>(datas: T[], num: number, format: LineFormatter<T>): string[] {
    const chunks: string[] = [];

    for (let start = 0; start < datas.length; start += num) {
        chunks.push(datas.slice(start, start + num).map((data, i) => format(data, start + i)).join(""));
    }

    return chunks;
}

export default {
    /** 每 num 筆資料一頁, 產生多個 embed */
    createEmbeds<T>(msg: InteractionMessage, datas: T[], title: string, num: number, format: LineFormatter<T>): Discord.EmbedBuilder[] {
        return chunkText(datas, num, format).map((text) => new Discord.EmbedBuilder()
            .setTitle(title.trim() ? title : null)
            .setDescription(text)
            .setFooter({
                text: msg.author.tag,
                iconURL: (msg.member ?? msg.author).displayAvatarURL()
            }));
    },

    /** 每 num 筆資料一則訊息, 依序送出 */
    async sendEmbeds<T>(msg: InteractionMessage, datas: T[], title: string, num: number, format: LineFormatter<T>): Promise<Discord.Message[]> {
        const messages: Discord.Message[] = [];

        for (const embed of this.createEmbeds(msg, datas, title, num, format)) {
            messages.push(await msg.channel!.send({ embeds: [embed] }));
        }

        return messages;
    },

    /** 排行用的序號, 補零至與總數相同位數 */
    padRank(rank: number, total: number): string {
        return String(rank).padStart(String(total).length, "0");
    },

    /** 將長文字切成不超過上限的段落, 優先於換行處切開 */
    splitText(text: string, limit: number): string[] {
        const parts: string[] = [];
        let rest = text;

        while (rest.length > limit) {
            const newline = rest.lastIndexOf("\n", limit);
            let end = newline > 0 ? newline : limit;

            // 不從代理對中間切開, 避免表情符號損毀
            if (end == limit && /[\uD800-\uDBFF]/.test(rest[end - 1])) --end;

            parts.push(rest.slice(0, end));
            rest = rest.slice(newline > 0 ? end + 1 : end);
        }

        return [...parts, rest].filter((part) => part.trim());
    },

    /** 由標記文字 <@id> 取出使用者ID */
    pickUserId(text: string): string | null {
        return /^<@!?(\d+)>$/.exec(text)?.[1] ?? null;
    },

    sleep(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    },

    /** [min, max] 內的隨機整數 */
    randInt(min: number, max: number): number {
        return crypto.randomInt(min, max + 1);
    },

    pickRandom<T>(items: readonly T[]): T {
        return items[crypto.randomInt(items.length)];
    },

    /** 回傳打亂後的新陣列 */
    shuffle<T>(items: readonly T[]): T[] {
        const result = [...items];

        for (let i = result.length - 1; i > 0; --i) {
            const j = crypto.randomInt(i + 1);
            [result[i], result[j]] = [result[j], result[i]];
        }

        return result;
    },

    /** 時間長度, 如 1d:2h:3m:4s, 預設省略開頭為零的單位 */
    timeFormat(time: number, isFull: boolean = false): string {
        const duration = moment.duration(time);
        const parts = [`${duration.seconds()}s`];

        if (isFull || duration.asMinutes() >= 1) parts.unshift(`${duration.minutes()}m`);
        if (isFull || duration.asHours() >= 1) parts.unshift(`${duration.hours()}h`);
        if (isFull || duration.asDays() >= 1) parts.unshift(`${Math.floor(duration.asDays())}d`);

        return parts.join(":");
    },

    /** 取得群內成員, 不在群內時為 null */
    async getGuildMember(guild: Discord.Guild, userId: string): Promise<Discord.GuildMember | null> {
        try {
            return await guild.members.fetch(userId);
        } catch (error) {
            const isMissing = error instanceof Discord.DiscordAPIError &&
                (error.code == Discord.RESTJSONErrorCodes.UnknownMember || error.code == Discord.RESTJSONErrorCodes.UnknownUser);
            if (isMissing) return null;
            throw error;
        }
    },

    /** 以 AES-256-GCM 加密, 可偵測內容是否遭竄改 */
    encrypt(text: string, key: string): string {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(key), iv);
        const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);

        return [CIPHER_VERSION, iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
    },

    /** 解密, 相容於舊版以 AES-256-CBC 儲存的資料 (iv:內容) */
    decrypt(text: string, key: string): string {
        const parts = text.split(":");

        if (parts[0] != CIPHER_VERSION) {
            const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), Buffer.from(parts[0], "hex"));
            return decipher.update(parts[1], "hex", "utf8") + decipher.final("utf8");
        }

        const [, iv, tag, content] = parts;
        const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(key), Buffer.from(iv, "hex"), { authTagLength: 16 });
        decipher.setAuthTag(Buffer.from(tag, "hex"));
        return decipher.update(content, "hex", "utf8") + decipher.final("utf8");
    },
};
