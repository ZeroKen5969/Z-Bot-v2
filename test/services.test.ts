import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test } from "node:test";
import type Discord from "discord.js";
import { config } from "../src/core/config";
import addscore from "../src/commands/ranking/addscore";
import accountDao, { type Account } from "../src/database/accountDao";
import bankDao from "../src/database/bankDao";
import autoReply from "../src/services/autoReply";
import contentFilter from "../src/services/contentFilter";
import { scoreGuess, validateGuess } from "../src/services/guessGame";
import lottery from "../src/services/lottery";
import ranking from "../src/services/ranking";
import { isDiscountFree } from "../src/services/steam";
import { parsePs, parseTasklist } from "../src/services/systemInfo";
import { calcWeekRewards } from "../src/services/weekReward";
import tools from "../src/utils/tools";
import { fakeMessage, OTHER } from "./fakes";
import gear from "../src/commands/wwm/gear";
import wwm from "../src/utils/wwm";

const KEY = "k".repeat(32);

test("tools: timeFormat", () => {
    assert.equal(tools.timeFormat(5000), "5s");
    assert.equal(tools.timeFormat(65000), "1m:5s");
    assert.equal(tools.timeFormat(90061000), "1d:1h:1m:1s");
    assert.equal(tools.timeFormat(5000, true), "0d:0h:0m:5s");
});

test("tools: splitText keeps every character within the limit", () => {
    const text = `${"a".repeat(15)}\n${"b".repeat(25)}${"😀".repeat(10)}`;
    const parts = tools.splitText(text, 20);
    assert.ok(parts.every((part) => part.length <= 20 && part.isWellFormed()));
    assert.equal(parts.join(""), text.replace("\n", ""));
    assert.deepEqual(tools.splitText("short", 20), ["short"]);
});

test("tools: padRank follows the number of digits", () => {
    assert.deepEqual([[1, 9], [1, 10], [10, 100], [1, 1000]].map(([rank, total]) => tools.padRank(rank, total)), ["1", "01", "010", "0001"]);
});

test("tools: encryption round trip, tampering and the previous format", () => {
    const encrypted = tools.encrypt("cookie=測試", KEY);
    assert.equal(tools.decrypt(encrypted, KEY), "cookie=測試");
    assert.throws(() => tools.decrypt(encrypted.slice(0, -2) + (encrypted.endsWith("00") ? "11" : "00"), KEY));

    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(KEY), iv);
    assert.equal(tools.decrypt(`${iv.toString("hex")}:${cipher.update("old", "utf8", "hex")}${cipher.final("hex")}`, KEY), "old");
});

test("tools: shuffle keeps the items and the original array", () => {
    const items = [1, 2, 3, 4, 5];
    assert.deepEqual(tools.shuffle(items).sort(), items);
    assert.deepEqual(items, [1, 2, 3, 4, 5]);
});

test("ranking: rank boundaries and rewards", () => {
    assert.deepEqual([0, 49, 50, 190, 699, 700, 9999].map((score) => ranking.rankOf(score)), [0, 0, 1, 2, 3, 4, 4]);
    assert.deepEqual([[0, 0], [2, 0], [4, 3], [1, 3]].map(([rank, claimed]) => ranking.guardReward(rank, claimed)), [0, 2, 3, 0]);
});

test("addscore: promotes the member and grants the reward once", async (t) => {
    let account: Account = { userId: OTHER, score: 45, weekScore: 3, rank: 0, status: 0 };
    t.mock.method(accountDao, "find", async () => account);
    t.mock.method(accountDao, "update", async (next: Account) => { account = next; });
    t.mock.method(bankDao, "find", async () => ({ userID: OTHER, coins: 0, bank: 0, guards: 1 }));
    const reward = t.mock.method(bankDao, "incrGuards", async () => undefined);

    const roles = new Map([[config.ranks[0].role, {}]]);
    const member = {
        id: OTHER,
        roles: {
            cache: roles,
            add: async (role: string) => void roles.set(role, {}),
            remove: async (removed: string[]) => removed.forEach((role) => roles.delete(role)),
        }
    };
    const run = async (score: string) => {
        const message = Object.assign(fakeMessage(), { guild: { members: { fetch: async () => member } } });
        await addscore.execute({} as ZClient, message, [`<@${OTHER}>`, score]);
        return message.sent[0].embeds?.[0].data.description ?? "";
    };

    assert.match(await run("10"), /青銅 -> 白銀\n免死: 1 -> 2\n積分: 45 -> 55\n週積分: 3 -> 13/);
    assert.deepEqual([...roles.keys()], [config.ranks[1].role]);
    await run("-999");
    assert.deepEqual([account.score, account.weekScore, account.rank], [0, 0, 0]);
    await run("60");
    assert.equal(reward.mock.callCount(), 1);
});

test("week reward: ties share a place and take up the following ones", () => {
    const accounts = [5, 9, 9, 3, 0].map((weekScore, i) => ({ userId: String(i), weekScore }) as Account);
    assert.deepEqual(calcWeekRewards(accounts).map(({ userId, place, guards }) => [userId, place, guards]), [["1", 1, 3], ["2", 1, 3], ["0", 3, 1]]);
});

test("guess game: validation and scoring", () => {
    assert.deepEqual(["12a4", "123", "1123", "1234"].map((guess) => validateGuess(guess, 4)), ["format", "length", "duplicate", null]);
    assert.deepEqual(scoreGuess("1234", "1243"), { a: 2, b: 2 });
    assert.deepEqual(scoreGuess("1234", "5678"), { a: 0, b: 0 });
});

test("lottery: draws unique sorted numbers within range", () => {
    for (let i = 0; i < 50; ++i) {
        const numbers = lottery.draw(5, 1, 6);
        assert.equal(new Set(numbers).size, 5);
        assert.deepEqual(numbers, [...numbers].sort((x, y) => x - y));
        assert.ok(numbers.every((number) => number >= 1 && number <= 6));
    }
});

test("auto reply: joins consecutive orders and stops at a gap", () => {
    const rule = (keyword: string, reply: string, order: number) => ({ keywords: [keyword], match: "includes" as const, ignoreCase: true, reply, order });
    const rules = [rule("A", "1", 1), rule("b", "2", 2), rule("c", "4", 4)];
    assert.equal(autoReply.createReply(rules, "abc"), "1, 2");
    assert.equal(autoReply.createReply(rules, "C"), "4");
    assert.equal(autoReply.createReply(rules, "xyz"), null);
});

test("content filter: matches the host and its subdomains only", () => {
    assert.deepEqual(["https://img.blocked.example/1.jpg", "https://blocked.example/", "https://notblocked.example/", "https://example.com/?q=blocked.example", "bad"]
        .map((url) => contentFilter.isBlockedUrl(url)), [true, true, false, false, false]);
});

test("steam: only discounted games count as free", () => {
    const game = (final: number, discount_percent: number, final_formatted: string) => ({ success: true, data: { price_overview: { final, discount_percent, final_formatted } } });
    assert.deepEqual([game(0, 100, "免費"), game(100, 0, "Free"), game(100, 50, "NT$ 1"), { success: true }, { success: false }].map(isDiscountFree), [true, true, false, false, false]);
});

test("system info: parses both platforms", () => {
    assert.deepEqual(parseTasklist('"System Idle Process","0","Services","0","8 K"\r\n"node.exe","12","Console","1","123,456 K"\r\n'),
        [{ name: "System Idle Process", pid: "0", usage: 8192 }, { name: "node.exe", pid: "12", usage: 123456 * 1024 }]);
    assert.deepEqual(parsePs("    1  1024 systemd\n   77 20480 node app\n"),
        [{ name: "systemd", pid: "1", usage: 1048576 }, { name: "node app", pid: "77", usage: 20971520 }]);
});

test("wwm: explains when the lookup service is down or too slow", async (t) => {
    const fail = (error: Error) => t.mock.method(globalThis, "fetch", async () => { throw error; });

    fail(new TypeError("fetch failed"));
    await assert.rejects(wwm.summary("1"), { message: "裝備查詢服務目前沒有啟動。" });

    fail(new DOMException("timed out", "TimeoutError"));
    await assert.rejects(wwm.summary("1"), { message: "查詢逾時，稍後再試。" });
});

test("gear: replies with a build link, or with a file when there is none", async (t) => {
    const loadout = { uid: "1", playerName: "P", region: "HMT", gear: [], combatPlan: { mainMartialArt: 1, secondaryMartialArt: 2, innerWaySlots: [] } };
    t.mock.method(wwm, "summary", async () => ({ text: "a\nb", gear: [] }));
    t.mock.method(wwm, "loadout", async () => loadout);
    t.mock.method(wwm, "envelope", async () => ({}));

    const run = async (link: () => Promise<{ url: string }>) => {
        t.mock.method(wwm, "link", link);
        const send = t.mock.fn(async (_: Discord.MessageCreateOptions) => undefined);
        await gear.execute({ prefix: "!" } as ZClient, { channel: { send } } as unknown as InteractionMessage, ["1"]);
        assert.equal(send.mock.callCount(), 1);
        const { embeds, files } = send.mock.calls[0].arguments[0];
        return { text: (embeds?.[0] as Discord.EmbedBuilder).data.description ?? "", files: files?.length ?? 0 };
    };

    const url = "https://example.com/#build=" + "x".repeat(1500);
    const linked = await run(async () => ({ url }));
    assert.ok(linked.text.includes(`](${url})`) && linked.files == 0);

    for (const link of [async () => { throw new Error("down"); }, async () => ({ url: url.repeat(3) })]) {
        const fallback = await run(link);
        assert.ok(!fallback.text.includes("https://") && fallback.files == 1);
    }
});
