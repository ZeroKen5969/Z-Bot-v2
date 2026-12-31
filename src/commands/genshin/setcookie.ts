import type Discord from "discord.js";
import { config } from "../../core/config";
import { getEnv } from "../../core/env";
import { CommandCategory, type Command } from "../../core/types";
import genshinDao from "../../database/genshinDao";
import genshin from "../../services/genshin";
import tools from "../../utils/tools";

export default {
    name: "setcookie",
    description: '設置原神cookie',
    users: config.owners,
    type: [CommandCategory.Genshin],
    dm: true,

    async execute(client: ZClient, msg: Discord.Message, args: string[]) {
        const key = getEnv().GENSHIN_COOKIE_KEY;
        if (!key) {
            await msg.reply({ content: '尚未設定加密金鑰, 無法使用此功能!' });
            return;
        }

        // cookie 等同帳號的登入憑證, 不可留在公開頻道
        if (msg.inGuild()) {
            await msg.delete();
            await msg.channel.send({ content: '請以私訊提供cookie, 已刪除原訊息!' });
            return;
        }

        const cookie = genshin.pickCookie(args);
        if (!cookie) {
            await msg.reply({ content: '需給予綁定cookie!' });
            return;
        }

        const { retcode, message, data } = await genshin.getGameAccounts(cookie);
        if (retcode != 0 || !data) {
            await msg.reply({ content: `取得帳號資訊錯誤! 錯誤代碼: ${retcode}, 錯誤訊息: ${message}` });
            return;
        }

        const uids = data.list.filter(({ game_biz }) => game_biz == "hk4e_global").map(({ game_uid }) => game_uid);
        await genshinDao.setCookie(msg.author.id, tools.encrypt(cookie, key), uids);

        const accounts = data.list.map(({ game_uid, nickname }) => `[${game_uid}] ${nickname}`).join(", ");
        await msg.reply({ content: `綁定完成! 綁定帳戶: ${accounts}` });
    },
} satisfies Command;
