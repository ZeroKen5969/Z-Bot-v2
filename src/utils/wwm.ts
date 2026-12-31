/**
 * 燕雲十六聲玩家資料查詢, 資料由另外架設的 wwm-toolbox 服務提供
 *
 * 服務位址由 WWM_TOOLBOX_URL 設定, 預設為同一台主機
 */

const DEFAULT_ORIGIN = "http://127.0.0.1:8712";
const TIMEOUT_MS = 40_000;

export interface WbmAffix {
    affixId: string;
    value: number;
}

export interface WbmGearPiece {
    slot: string;
    itemId: string;
    baseAttributes: Record<string, number>;
    affixes: WbmAffix[];
    suffixId: string | null;
}

export interface WbmLoadout {
    uid: string;
    playerName: string | null;
    region: string;
    gear: WbmGearPiece[];
    combatPlan: {
        mainMartialArt: number | string | null;
        secondaryMartialArt: number | string | null;
        innerWaySlots: Array<number | string> | null;
    };
}

export interface WbmSummary {
    text: string;
    gear: Array<Record<string, unknown>>;
}

export interface WbmProfile {
    nickname?: string;
    level?: number;
    school?: number;
    server_hostnum?: number;
    pid?: string;
}

interface ToolboxErrorBody {
    error?: { code?: string; message?: string };
}

const ERROR_TEXT: Record<string, string> = {
    invalid_input: "角色編號格式錯誤，僅限數字。",
    not_found: "查不到這個角色編號，確認一下編號是否正確。",
    unavailable: "遊戲資料服暫時連不上，稍後再試。",
    upstream_rejected: "遊戲資料服拒絕了請求，稍後再試。",
    token_rejected: "gate token 過期，重試一次應該就好。",
};

function origin(): string {
    return (process.env.WWM_TOOLBOX_URL || DEFAULT_ORIGIN).replace(/\/+$/, "");
}

async function request<T>(path: string): Promise<T> {
    const response = await fetch(origin() + path, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) => {
        const isTimeout = error instanceof Error && error.name == "TimeoutError";
        throw new Error(isTimeout ? "查詢逾時，稍後再試。" : "裝備查詢服務目前沒有啟動。", { cause: error });
    });
    const body = (await response.json().catch(() => null)) as (T & ToolboxErrorBody) | null;
    if (!response.ok) {
        const code = body?.error?.code || "unavailable";
        throw new Error(ERROR_TEXT[code] || `toolbox 錯誤 (${code})：${body?.error?.message || response.status}`);
    }
    return body as T;
}

export default {
    origin,

    /** Resolve a number_id and return its public profile fields. */
    profile(numberId: string) {
        return request<WbmProfile>(`/v1/players/${numberId}`);
    },

    /** The uidLoadout JSON where-builds-meet's UID import consumes. */
    loadout(numberId: string) {
        return request<WbmLoadout>(`/v1/players/${numberId}/loadout`);
    },

    /** Plain-text gear summary plus a flat gear list. */
    summary(numberId: string) {
        return request<WbmSummary>(`/v1/players/${numberId}/summary`);
    },

    /** The wwm-dashboard import envelope, for WBM's paste flow. */
    envelope(numberId: string) {
        return request<Record<string, unknown>>(`/v1/players/${numberId}/wbm?format=envelope`);
    },

    /** where-builds-meet 的分享連結, 配裝內容就在網址裡, 不需另外提供網頁 */
    link(numberId: string) {
        return request<{ url: string }>(`/v1/players/${numberId}/link`);
    },

    /** Nickname -> candidate players. */
    search(nickname: string, limit = 10) {
        return request<{ results: Array<Record<string, unknown>> }>(
            `/v1/search?nickname=${encodeURIComponent(nickname)}&limit=${limit}`,
        );
    },

    /** where-builds-meet site; its Build tab -> Import via UID takes this number_id. */
    siteUrl() {
        return process.env.WBM_SITE_URL || "https://greydust.github.io/where-builds-meet/";
    },
};
