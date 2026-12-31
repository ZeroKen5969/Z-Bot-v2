import { CommandCategory, type Command } from "../../../core/types";
import loveCard, { findCardConfig } from "../../../services/loveCard";

const card = findCardConfig();

export default {
    name: 'card',
    description: '小卡片',
    enabled: !!card,
    users: card?.users,
    type: [CommandCategory.Universal],
    hide: true,
    slash: {
        params: [],
        ephemeral: true,
    },
    slashOnly: true,
    dm: true,
    delete: true,

    async execute(client: ZClient, msg: ZChatInputCommandInteraction) {
        if (!card) return;

        const [from, to] = await Promise.all([
            client.users.fetch(card.from),
            client.users.fetch(card.to),
        ]);

        const image = await loveCard.render(
            card,
            from.displayAvatarURL({ size: 256, extension: "png" }),
            to.displayAvatarURL({ size: 256, extension: "png" })
        );

        await msg.channel!.send({ files: [{ attachment: image, name: "card.png" }] });
    },
} satisfies Command;
