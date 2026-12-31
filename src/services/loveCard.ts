import fs from "fs";
import path from "path";
import { config } from "../core/config";
import { logger } from "../core/logger";
import dates from "../utils/dates";

const WIDTH = 500;
const HEIGHT = 300;
const AVATAR_SIZE = 60;

type CardConfig = NonNullable<typeof config.loveCard>;

/** 卡片設定, 未設定或缺少素材時為 null */
export function findCardConfig(card = config.loveCard): CardConfig | null {
    if (!card) return null;

    const missing = [card.titleFont, card.captionFont, card.background].filter((file) => !fs.existsSync(file));
    if (missing.length) {
        logger.warn(`Love card is disabled, missing files: ${missing.join(", ")}`);
        return null;
    }

    return card;
}

export default {
    /** 以兩個頭像的網址產生紀念卡片 (png) */
    async render(love: CardConfig, from: string, to: string): Promise<Buffer> {
        // 使用時才載入, 避免未使用卡片功能時也需要原生模組
        const canvas = await import("canvas-constructor/skia");
        canvas.loadFont("CardTitle", [path.resolve(love.titleFont)]);
        canvas.loadFont("CardCaption", [path.resolve(love.captionFont)]);

        const days = Math.ceil(dates.now().diff(dates.parseDate(love.date), "days", true));

        const fromAvatar = await canvas.loadImage(from);
        const toAvatar = await canvas.loadImage(to);
        const background = await canvas.loadImage(path.resolve(love.background));

        return new canvas.Canvas(WIDTH, HEIGHT)
            .setTextAlign("center")
            .printRoundedImage(background, 0, 0, WIDTH, HEIGHT, 15)
            .setShadowColor("rgba(22, 22, 22, 1)")
            .setShadowOffsetY(5)
            .setShadowBlur(10)

            .printCircularImage(fromAvatar, AVATAR_SIZE, AVATAR_SIZE, AVATAR_SIZE - 10)
            .printCircularImage(toAvatar, WIDTH - AVATAR_SIZE, AVATAR_SIZE, AVATAR_SIZE - 10)
            .setColor("#FFC1E0")
            .setTextFont("italic 2.5em CardTitle, serif")
            .printText(love.title, WIDTH / 2, 70)

            .setColor("#ffd5ffff")
            .setTextFont('italic 1.3em "Fira Sans", serif')
            .printText(love.text[0], WIDTH / 2, 160)
            .printText(love.text[1], WIDTH / 2, 200)
            .printText(love.text[2], WIDTH / 2, 240)

            .setTextAlign("left")
            .setColor("#FFBFFF")
            .setTextFont('small-caps 0.9em CardCaption')
            .printText(`${days} days`, 10, HEIGHT - 15)

            .setTextAlign("right")
            .setColor("#FFBFFF")
            .setTextFont('small-caps 0.9em CardCaption')
            .printText(love.date, WIDTH - 10, HEIGHT - 15)

            .toBuffer("png");
    },
};
