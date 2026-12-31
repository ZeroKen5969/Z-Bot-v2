import { GoogleGenAI, type Chat } from "@google/genai";
import Discord from "discord.js";
import { config } from "../core/config";
import { getEnv } from "../core/env";
import { logger } from "../core/logger";
import chatDao from "../database/chatDao";
import tools from "../utils/tools";

const MAX_MESSAGE_LENGTH = 2000; // Discord 單則訊息的長度上限

const chats = new Map<string, Chat>();
const queues = new Map<string, Promise<unknown>>();

async function getChat(key: string, apiKey: string): Promise<Chat> {
    const existing = chats.get(key);
    if (existing) return existing;

    const chat = new GoogleGenAI({ apiKey }).chats.create({
        model: config.ai.model,
        config: {
            systemInstruction: config.ai.persona.join("\n"),
            temperature: 1,
            maxOutputTokens: 2000,
        },
        history: await chatDao.getHistory(key),
    });
    chats.set(key, chat);

    return chat;
}

/** 同一個對話依序處理, 避免同時送出時紀錄錯亂 */
async function enqueue<T>(key: string, job: () => Promise<T>): Promise<T> {
    const previous = queues.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(job);
    queues.set(key, current);

    try {
        return await current;
    } finally {
        if (queues.get(key) == current) queues.delete(key);
    }
}

async function ask(key: string, apiKey: string, message: Discord.Message): Promise<string> {
    const content = `ZXTFrom: <@${message.author.id}>\nZXTMessage: ${message.content}`;
    const chat = await getChat(key, apiKey);
    const { text } = await chat.sendMessage({ message: content });

    // 內容可能因安全限制而為空
    if (!text) return "...";

    await chatDao.addHistory(key, [
        { role: "user", parts: [{ text: content }] },
        { role: "model", parts: [{ text }] },
    ]);

    return text;
}

/** 訊息是否在對 bot 說話 */
async function isTalkingToBot(client: ZClient, message: Discord.Message): Promise<boolean> {
    if (!message.inGuild()) return config.ai.directMessageUsers.includes(message.author.id);
    if (message.mentions.has(client.user, { ignoreEveryone: true, ignoreRoles: true })) return true;
    if (!message.reference?.messageId) return false;

    const repliedTo = await message.fetchReference().catch(() => null);
    return repliedTo?.author.id == client.user.id;
}

export default {
    /** 對 bot 說話時以 AI 回覆, 私訊以使用者, 伺服器以整個伺服器為一個對話, 回傳是否已處理 */
    async handle(client: ZClient, message: Discord.Message): Promise<boolean> {
        const apiKey = getEnv().GEMINI_SECRET;
        if (!apiKey || !message.content.trim() || !message.channel.isSendable()) return false;
        if (!await isTalkingToBot(client, message)) return false;

        const key = message.guildId ?? message.author.id;
        await message.channel.sendTyping();

        try {
            const reply = await enqueue(key, () => ask(key, apiKey, message));
            for (const part of tools.splitText(reply, MAX_MESSAGE_LENGTH)) {
                await message.channel.send({ content: part });
            }
        } catch (error) {
            logger.error("AI chat failed", error);
            chats.delete(key); // 下次由資料庫重新載入, 避免記憶體內的紀錄不完整
            await message.channel.send({ content: "暫時無法回覆, 請稍後再試..." });
        }

        return true;
    },

    /** 清除對話紀錄 */
    async reset(key: string): Promise<void> {
        await enqueue(key, async () => {
            chats.delete(key);
            await chatDao.clear(key);
        });
    },
};
