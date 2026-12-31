import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import Discord from "discord.js";
import auth from "../src/core/auth";
import { CommandRegistry } from "../src/core/commandRegistry";
import { parseConfig } from "../src/core/config";
import { Cooldowns } from "../src/core/cooldowns";
import { handleInteraction, handleMessage, parseLine, runCommand } from "../src/core/dispatcher";
import { parseEnv } from "../src/core/env";
import { request, requestJson } from "../src/core/http";
import { loadModules } from "../src/core/loader";
import { Scheduler } from "../src/core/scheduler";
import type { Command, EventHandler, Task } from "../src/core/types";
import { fakeMessage, USER } from "./fakes";

const src = path.resolve("src");
const command = (option: Partial<Command>): Command => ({ name: "test", description: "test", execute: async () => undefined, ...option });
const createClient = (...commands: Command[]) => ({
    prefix: "!", commands: new CommandRegistry(commands), cooldowns: new Cooldowns(), toggles: new Map(), user: { id: "bot" },
}) as unknown as ZClient;
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("env: lists every problem without leaking values", () => {
    assert.throws(() => parseEnv({ BOT_TOKEN: "secret", XDB_URI: "secret-uri" }), (error: Error) => {
        assert.match(error.message, /BOT_PREFIX/);
        assert.match(error.message, /XDB_URI/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
    });
});

test("env: blank optional values are treated as missing", () => {
    const env = parseEnv({ ...process.env, GEMINI_SECRET: "", DEV_MODE: "true" });
    assert.equal(env.GEMINI_SECRET, undefined);
    assert.equal(env.DEV_MODE, true);
});

test("config: ignores unknown keys, rejects bad IDs and unordered ranks", () => {
    const load = () => JSON.parse(fs.readFileSync("config/bot.example.json", "utf8")) as Record<string, never>;
    assert.ok(parseConfig(load()));
    assert.deepEqual(parseConfig({ ...load(), later: 1, ai: { ...load().ai as object, later: 1 } }), parseConfig(load()));
    assert.throws(() => parseConfig({ ...load(), later: 1, owners: [] }), /owners/);
    assert.throws(() => parseConfig({ ...load(), owners: ["123"] }), /Discord ID/);
    assert.throws(() => parseConfig({ ...load(), ranks: [...load().ranks as unknown[]].reverse() }), /ascending/);
});

test("every command, event and task module loads", () => {
    const commands = loadModules<Command>(path.join(src, "commands"));
    const registry = new CommandRegistry(commands); // 名稱重複時會拋出例外

    assert.equal(registry.all().length, commands.filter(({ enabled }) => enabled != false).length);
    assert.equal(registry.find("card"), undefined); // 範例設定未提供卡片
    assert.equal(registry.find("p")?.name, "play");
    assert.equal(registry.find("gear")?.dm, true);
    assert.deepEqual(registry.slashCommands().map(({ name }) => name).sort(), ["gear", "help", "resetchat"]);

    const events = loadModules<EventHandler>(path.join(src, "events")).map(({ name }) => name);
    assert.ok(events.every((name) => (Object.values(Discord.Events) as string[]).includes(name)));
    assert.ok(loadModules<Task>(path.join(src, "tasks")).every(({ interval }) => interval >= 60 * 1000));
});

test("registry: rejects duplicate names", () => {
    assert.throws(() => new CommandRegistry([command({ name: "a" }), command({ name: "b", aliases: ["a"] })]), /Duplicate/);
});

test("registry: restricted slash commands are hidden from members by default", () => {
    const [slash] = new CommandRegistry([command({ permissions: ["ManageGuild"], slash: { params: [{ name: "id" }] } })]).slashCommands();
    assert.equal(slash.default_member_permissions, String(Discord.PermissionFlagsBits.ManageGuild));
    assert.equal(slash.options?.[0].required, true);
});

test("auth: any matching permission, role or user is enough", () => {
    const { member } = fakeMessage({ permissions: ["ManageGuild"] });
    assert.ok(member);
    assert.equal(auth.canUse(member, command({})), true);
    assert.equal(auth.canUse(member, command({ permissions: ["ManageGuild"] })), true);
    assert.equal(auth.canUse(member, command({ permissions: ["Administrator"] })), false);
    assert.equal(auth.canUse(member, command({ permissions: ["Administrator"], users: [USER] })), true);
    assert.equal(auth.canUse({ id: USER } as Discord.User, command({ permissions: ["ManageGuild"] })), false);
});

test("auth: the loosest matching setting wins", () => {
    const admin = fakeMessage({ permissions: ["ManageGuild", "KickMembers"] }).member;
    const guest = fakeMessage().member;
    const cooldown = { ManageGuild: 5, KickMembers: 0, Default: 9 };
    const channels = { ManageGuild: [], Default: ["other"] };

    assert.equal(auth.cooldownOf(admin, command({ cooldown })), 0);
    assert.equal(auth.cooldownOf(guest, command({ cooldown })), 9);
    assert.equal(auth.isAllowedChannel(admin, "c1", command({ channels })), true);
    assert.equal(auth.isAllowedChannel(guest, "c1", command({ channels })), false);
});

test("cooldowns: expire and reset", (t) => {
    t.mock.timers.enable({ apis: ["Date"] });
    const cooldowns = new Cooldowns();
    cooldowns.start(USER, "a", 1000);
    assert.equal(cooldowns.remaining(USER, "a"), 1000);
    assert.equal(cooldowns.remaining(USER, "b"), 0);
    t.mock.timers.tick(1000);
    assert.equal(cooldowns.remaining(USER, "a"), 0);
    cooldowns.start(USER, "a", 1000);
    assert.equal(cooldowns.reset(USER, "a"), true);
    assert.equal(cooldowns.reset(USER, "a"), false);
});

test("dispatcher: parses names and arguments", () => {
    assert.deepEqual(parseLine("!", "!play  a b "), { name: "play", args: ["a", "b"] });
    assert.equal(parseLine("!", "play"), null);
    assert.equal(parseLine("!", "!"), null);
});

test("dispatcher: a failing command is reported to the user", async (t) => {
    t.mock.method(process.stderr, "write", () => true);
    const message = fakeMessage();
    await runCommand(createClient(), command({ execute: () => Promise.reject(new Error("boom")) }), message, []);
    assert.match(message.sent[0].content ?? "", /發生錯誤/);
});

test("dispatcher: runs each line and enforces permission and cooldown", async () => {
    const calls: string[][] = [];
    const execute = async (_: unknown, __: unknown, args: string[]) => void calls.push(args);
    const client = createClient(command({ name: "a", cooldown: 5000, execute }), command({ name: "b", permissions: ["ManageGuild"], execute }), command({ name: "c", slashOnly: true, execute }));
    const message = fakeMessage({ content: "!a 1\n!a 2\n!b 3\n!c 4\nhello" });

    await handleMessage(client, message);
    await tick();
    assert.deepEqual(calls, [["1"]]);
    assert.match(message.sent[0].content ?? "", /冷卻/);
});

test("dispatcher: ignores guilds that are not allowed", async () => {
    let called = false;
    const message = Object.assign(fakeMessage({ content: "!a" }), { guildId: "1" });
    await handleMessage(createClient(command({ name: "a", execute: async () => { called = true; } })), message);
    assert.equal(called, false);
});

test("scheduler: never overlaps and survives failures", async (t) => {
    const write = t.mock.method(process.stderr, "write", () => true);
    const scheduler = new Scheduler({} as ZClient);
    let runs = 0;
    let finish = () => { };
    const task: Task = { name: "slow", interval: 1000, execute: () => { ++runs; return new Promise((resolve) => { finish = resolve; }); } };

    const first = scheduler.run(task);
    await scheduler.run(task);
    assert.equal(runs, 1);
    finish();
    await first;

    await scheduler.run({ name: "bad", interval: 1000, execute: () => { throw new Error("boom"); } });
    assert.match(String(write.mock.calls.at(-1)?.arguments[0]), /Task failed: bad/);
    void scheduler.run(task);
    assert.equal(runs, 2);
    finish();
    await scheduler.stop();
});

test("http: sends the query, and fails on errors without exposing it", async (t) => {
    const server = createServer((req, res) => {
        res.statusCode = req.url?.startsWith("/ok") ? 200 : 503;
        res.end(JSON.stringify({ url: req.url }));
    }).listen(0);
    t.after(() => server.close());
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    assert.deepEqual(await requestJson(`${base}/ok`, { query: { a: "1 2" } }), { url: "/ok?a=1+2" });
    await assert.rejects(request(`${base}/bad`, { query: { token: "secret" } }), (error: Error) => /HTTP 503/.test(error.message) && !error.message.includes("secret"));
});

test("interactions: explain why a slash command is not available", async () => {
    const execute = async () => assert.fail("must not run");
    const client = createClient(command({ name: "gear", slash: { params: [] }, execute }));
    const replies: string[] = [];
    const interact = (guildId: string | null) => handleInteraction(client, {
        guildId, commandName: "gear", user: { id: USER },
        isChatInputCommand: () => true, inCachedGuild: () => guildId != null,
        reply: async ({ content }: { content: string }) => replies.push(content),
    } as unknown as Discord.Interaction);

    await interact("999999999999999999");
    await interact(null);
    assert.deepEqual(replies, ["此伺服器未開放使用指令!", "此指令無法在私訊使用!"]);
});
