import Discord from "discord.js";

/** 以 embed 顯示圖片, 沒有圖片時告知使用者 */
export default async function sendImage(msg: Discord.Message<true>, imageUrl: string | null | undefined): Promise<void> {
    if (!imageUrl) {
        await msg.channel.send({ content: '查無圖片!' });
        return;
    }

    const embed = new Discord.EmbedBuilder()
        .setImage(imageUrl)
        .setFooter({ text: msg.author.tag, iconURL: msg.author.displayAvatarURL() });

    await msg.channel.send({ embeds: [embed] });
}
