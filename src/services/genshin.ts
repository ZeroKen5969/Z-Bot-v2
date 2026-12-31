import { requestJson } from "../core/http";

const TAKUMI_URL = "https://api-os-takumi.mihoyo.com";
const HOYOLAB_URL = "https://bbs-api-os.hoyolab.com";
const SIGN_URL = "https://sg-hk4e-api.hoyolab.com";
const SIGN_ACT_ID = "e202102251931481";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.3";

interface ApiResponse {
    retcode: number;
    message: string;
}

interface GameAccount {
    game_biz: string;
    game_uid: string;
    nickname: string;
}

/** 綁定驗證時接受的 cookie 欄位 */
const CookieFields = new Set([
    "account_id", "account_id_v2", "account_mid_v2", "cookie_token", "cookie_token_v2",
    "ltmid", "ltmid_v2", "ltoken", "ltoken_v2", "ltuid", "ltuid_v2",
]);

function headers(cookie: string): Record<string, string> {
    return { "cookie": cookie, "user-agent": USER_AGENT };
}

export const SignCode = {
    Success: 0,
    CommunitySigned: 2001,
    GameSigned: -5003,
} as const;

export default {
    /** 只保留需要的 cookie 欄位 */
    pickCookie(parts: string[]): string {
        return parts.filter((part) => CookieFields.has(part.split("=")[0])).join(" ");
    },

    getGameAccounts(cookie: string): Promise<ApiResponse & { data: { list: GameAccount[] } | null }> {
        return requestJson(`${TAKUMI_URL}/binding/api/getUserGameRolesByCookie`, { headers: headers(cookie) });
    },

    /** hoyolab 社群簽到 */
    signCommunity(cookie: string): Promise<ApiResponse> {
        return requestJson(`${HOYOLAB_URL}/community/apihub/wapi/mission/signIn`, { method: "POST", headers: headers(cookie) });
    },

    /** 原神每日簽到 */
    signGame(cookie: string): Promise<ApiResponse> {
        return requestJson(`${SIGN_URL}/event/sol/sign`, {
            method: "POST",
            query: { act_id: SIGN_ACT_ID },
            headers: {
                ...headers(cookie),
                "referer": "https://act.hoyolab.com/",
                "origin": "https://act.hoyolab.com"
            },
        });
    },
};
