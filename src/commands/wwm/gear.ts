import Discord from "discord.js";
import wwm, { WbmLoadout, WbmSummary } from "../../utils/wwm";
import { logger } from "../../core/logger";
import { CommandCategory, type Command } from "../../core/types";

// 內嵌訊息的內文上限為 4096 字, 需保留摘要的空間
const MAX_LINK_LENGTH = 3500;

/**
 * 燕雲十六聲裝備查詢 + where-builds-meet 匯入。
 *
 * 資料來自 wwm-toolbox 服務。prefix `gear <uid>` 與
 * slash `/gear` 共用同一支：slash 走 editReply，prefix 走 channel.send。
 */
export default {
    name: "gear",
    aliases: ["uid", "配裝", "wwm"],
    description: "查詢燕雲十六聲玩家裝備，並產生 where-builds-meet 配裝連結",
    type: [CommandCategory.Wwm],
    dm: true,
    example: "gear 1234567890",
    slash: {
        params: [{
            name: "角色編號",
            description: "遊戲內顯示的角色編號（number_id）",
        }],
    },

    async execute(client: ZClient, msg: InteractionMessage, args: string[]) {
        const numberId = (args[0] || "").trim();
        if (!/^\d{1,20}$/.test(numberId)) {
            await reply(msg, { content: `需給予角色編號！用法：\`${client.prefix}gear 1234567890\`` });
            return;
        }

        try {
            const [summary, loadout, link] = await Promise.all([
                wwm.summary(numberId),
                wwm.loadout(numberId),
                findLink(numberId),
            ]);

            const embed = buildEmbed(numberId, summary, loadout, link);

            if (link) {
                await reply(msg, { embeds: [embed] });
                return;
            }

            // 無法產生連結時, 改為提供可手動匯入的檔案
            const envelope = await wwm.envelope(numberId);
            const file = new Discord.AttachmentBuilder(
                Buffer.from(JSON.stringify(envelope, null, 1), "utf-8"),
                { name: `wbm_import_${numberId}.json` },
            );
            await reply(msg, {
                content: "目前無法產生連結，請到 where-builds-meet 的「配裝」頁，點「從官方網站匯入」並使用附上的檔案。",
                embeds: [embed],
                files: [file],
            });
        } catch (error) {
            logger.warn(`Gear lookup failed: ${numberId}`, error);
            const text = error instanceof Error ? error.message : String(error);
            await reply(msg, { content: `查詢失敗：${text}` });
        }
    },
} satisfies Command;

function isSlash(msg: InteractionMessage): msg is ZChatInputCommandInteraction {
    const maybe = msg as Discord.ChatInputCommandInteraction;
    return typeof maybe.isChatInputCommand === "function" && maybe.isChatInputCommand();
}

type Reply = Pick<Discord.MessageCreateOptions, "content" | "embeds" | "files">;

async function reply(msg: InteractionMessage, content: Reply) {
    if (isSlash(msg)) await msg.editReply(content);
    else await msg.channel.send(content);
}

/** 配裝越多網址越長, 超過 Discord 的長度限制時視同沒有連結 */
async function findLink(numberId: string): Promise<string | null> {
    try {
        const { url } = await wwm.link(numberId);
        return url.length <= MAX_LINK_LENGTH ? url : null;
    } catch (error) {
        logger.warn(`Gear link failed: ${numberId}`, error);
        return null;
    }
}

function buildEmbed(numberId: string, summary: WbmSummary, loadout: WbmLoadout, link: string | null): Discord.EmbedBuilder {
    const plan = loadout.combatPlan;
    const innerWays = (plan.innerWaySlots || []).filter(slot => slot != null && slot !== 0);

    const embed = new Discord.EmbedBuilder()
        .setTitle(`🎯 ${loadout.playerName || `UID ${numberId}`}`)
        .setDescription([
            ...link ? [`### [🔗 開啟這份配裝](${link})`, "開啟後按「匯入」即可在 where-builds-meet 計算傷害。\n"] : [],
            ...summary.text.split("\n").slice(0, 4),
        ].join("\n"))
        .setColor(0x8a4fff)
        .setFooter({ text: `region ${loadout.region} · ${wwm.siteUrl()}` });

    const lines = loadout.gear.map(piece => {
        const suffix = piece.suffixId == null ? "-" : piece.suffixId;
        return `\`${piece.slot.padStart(2, " ")}\` itemId \`${piece.itemId}\` 詞綴 ×${piece.affixes.length} 套裝 ${suffix}`;
    });

    embed.addFields(
        { name: "裝備", value: lines.join("\n") || "（無裝備資料）", inline: false },
        {
            name: "武功／心法",
            value: `主 ${plan.mainMartialArt ?? "-"}｜副 ${plan.secondaryMartialArt ?? "-"}\n`
                + `心法 slots：${innerWays.length ? innerWays.join(", ") : "-"}`,
            inline: false,
        },
    );
    return embed;
}
