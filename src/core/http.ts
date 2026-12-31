interface RequestOption {
    method?: "GET" | "POST";
    headers?: Record<string, string>;
    query?: Record<string, string>;
    timeout?: number;
}

const DEFAULT_TIMEOUT = 15 * 1000;

/** 送出請求, 非 2xx 或逾時皆視為失敗 */
export async function request(url: string, option: RequestOption = {}): Promise<Response> {
    const target = new URL(url);
    for (const [key, value] of Object.entries(option.query ?? {})) {
        target.searchParams.set(key, value);
    }

    const response = await fetch(target, {
        method: option.method ?? "GET",
        headers: option.headers,
        signal: AbortSignal.timeout(option.timeout ?? DEFAULT_TIMEOUT),
    });

    if (!response.ok) {
        await response.body?.cancel();
        // 只留下主機與路徑, 查詢參數可能含有個人資料
        throw new Error(`${option.method ?? "GET"} ${target.host}${target.pathname} failed: HTTP ${response.status}`);
    }

    return response;
}

export async function requestJson<T>(url: string, option?: RequestOption): Promise<T> {
    const response = await request(url, option);
    return await response.json() as T;
}
