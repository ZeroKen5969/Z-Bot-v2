import { requestJson } from "../core/http";
import type { FreeDetail } from "../database/steamDao";
import tools from "../utils/tools";

const API_URL = "https://api.steampowered.com";
const STORE_URL = "https://store.steampowered.com";
const FREE_TEXTS = ["Free", "免費"];
const CHUNK_SIZE = 100;
const REQUEST_INTERVAL = 2500; // 避免被限制請求

interface AppDetail {
    success: boolean;
    data?: {
        price_overview?: {
            final: number;
            discount_percent: number;
            final_formatted: string;
        };
    };
}

/** 是否為限時免費 (原本需付費) */
export function isDiscountFree({ success, data }: AppDetail): boolean {
    const price = data?.price_overview;
    if (!success || !price) return false;

    return price.discount_percent >= 100 || (price.final > 0 && FREE_TEXTS.includes(price.final_formatted));
}

async function getAppIds(): Promise<string[]> {
    const { applist } = await requestJson<{ applist: { apps: { appid: number }[] } }>(`${API_URL}/ISteamApps/GetAppList/v2`);
    return applist.apps.map(({ appid }) => String(appid));
}

export default {
    /** 分批查詢免費遊戲, 略過 cacheTime 內查過的遊戲 */
    async *findFreeGames(cache: Map<string, FreeDetail>, cacheTime: number): AsyncGenerator<{ checked: string[], free: string[] }> {
        const expireTime = Date.now() - cacheTime;
        const appIds = (await getAppIds()).filter((id) => (cache.get(id)?.lastUpdatedTime ?? 0) < expireTime);

        for (let start = 0; start < appIds.length; start += CHUNK_SIZE) {
            const details = await requestJson<Record<string, AppDetail>>(`${STORE_URL}/api/appdetails`, {
                query: { appids: appIds.slice(start, start + CHUNK_SIZE).join(","), filters: "price_overview" },
            });

            yield {
                checked: Object.keys(details),
                free: Object.keys(details).filter((id) => isDiscountFree(details[id])),
            };

            await tools.sleep(REQUEST_INTERVAL);
        }
    },

    getStoreUrl(appid: string): string {
        return `${STORE_URL}/app/${appid}`;
    },
};
