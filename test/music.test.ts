import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import loadmusic from "../src/commands/music/loadmusic";
import play from "../src/commands/music/play";
import remove from "../src/commands/music/remove";
import repeat from "../src/commands/music/repeat";
import search from "../src/commands/music/search";
import musicDao, { restoreTracks, serializeTrack, type PlayerState } from "../src/database/musicDao";
import musicPlayer, { fixMixUrl } from "../src/services/musicPlayer";
import musicStore from "../src/services/musicStore";
import { createMusicClient, createTrack, fakeMessage } from "./fakes";

const saved: PlayerState[] = [];
mock.method(musicDao, "saveCache", async (state: PlayerState) => void saved.push(state));
const removeCache = mock.method(musicDao, "removeCache", async () => undefined);

const GUILD = fakeMessage().guildId;
const titles = (tracks: Iterable<{ title: string }>) => [...tracks].map(({ title }) => title);

beforeEach(async () => {
    await musicStore.flush();
    saved.length = 0;
});

async function createPlaying(...names: string[]) {
    const context = createMusicClient();
    const player = await context.manager.createPlayer({ guildId: GUILD, voiceId: "v1", textId: "c1" });
    player.queue.add(names.map(createTrack));
    await player.play();
    return { ...context, player };
}

test("fixMixUrl: only rewrites mix playlist links", () => {
    assert.equal(fixMixUrl("https://www.youtube.com/playlist?list=RDabc"), "https://www.youtube.com/watch?list=RDabc&v=abc");
    assert.equal(fixMixUrl("https://www.youtube.com/playlist?list=PLabc"), null);
    assert.equal(fixMixUrl("some song name"), null);
});

test("play: a song name without results gets an answer", async () => {
    const { client } = createMusicClient();
    const message = fakeMessage();
    await play.execute(client, message, ["no", "such", "song"]);
    assert.deepEqual(message.sent.map(({ content }) => content), ["未發現任何曲目!"]);
});

test("play: requires a voice channel shared with the bot", async () => {
    const { client } = await createPlaying("a");
    const outside = fakeMessage({ voiceId: null });
    const elsewhere = fakeMessage({ voiceId: "v2" });
    await play.execute(client, outside, ["x"]);
    await play.execute(client, elsewhere, ["x"]);
    assert.match(outside.sent[0].content ?? "", /需在語音頻道中/);
    assert.match(elsewhere.sent[0].content ?? "", /相同頻道/);
});

test("play: queues a whole playlist and starts playing", async () => {
    const { client, manager, played } = createMusicClient();
    const message = fakeMessage();
    manager.results.push({ type: "PLAYLIST", tracks: ["a", "b", "c"].map(createTrack) });
    await play.execute(client, message, ["list"]);

    assert.deepEqual(played, ["a"]);
    assert.deepEqual(titles(manager.players.get(GUILD)!.queue), ["b", "c"]);
    assert.match(message.sent[0].content ?? "", /`3`首.*3m:0s/);
});

test("search: cancelling leaves the queue unchanged", async () => {
    const { client, manager, player } = await createPlaying("a");
    const message = fakeMessage();
    manager.results.push({ type: "SEARCH", tracks: [createTrack("x")] });
    await search.execute(client, message, ["x"]);
    assert.equal(player.queue.size, 0);
    assert.equal(message.sent.at(-1)?.content, "終止搜尋...");
});

for (const loop of ["none", "track", "queue"] as const) {
    test(`remove: drops only the current track while looping ${loop}`, async () => {
        const { client, player, played } = await createPlaying("a", "b", "c");
        player.setLoop(loop);
        await remove.execute(client, fakeMessage(), []);

        assert.deepEqual(played, ["a", "b"]);
        assert.equal(player.queue.current?.title, "b");
        assert.deepEqual(titles(player.queue), ["c"]);
        assert.equal(player.loop, loop);
    });
}

test("remove: validates the position", async () => {
    const { client, player } = await createPlaying("a", "b", "c");
    for (const position of ["0", "3", "-1", "x", "1.5"]) {
        const message = fakeMessage();
        await remove.execute(client, message, [position]);
        assert.match(message.sent[0].content ?? "", /位置不正確/, position);
    }
    await remove.execute(client, fakeMessage(), ["2"]);
    assert.deepEqual(titles(player.queue), ["b"]);
});

test("repeat: toggles between off and the requested mode", async () => {
    const { client, player } = await createPlaying("a");
    for (const [args, expected] of [[[], "track"], [["all"], "queue"], [["all"], "none"]] as const) {
        await repeat.execute(client, fakeMessage(), [...args]);
        assert.equal(player.loop, expected);
    }
});

test("loadmusic: replaces what is playing with every saved track", async (t) => {
    t.mock.method(musicDao, "loadPlaylist", async () => ["x", "y"].map(createTrack));
    const { client, player, played } = await createPlaying("a", "b");
    player.setLoop("track");
    await loadmusic.execute(client, fakeMessage());

    assert.deepEqual(played, ["a", "x"]);
    assert.deepEqual(titles(player.queue), ["y"]);
    assert.equal(player.loop, "queue");
});

test("store: merges changes and saves the full queue once", async () => {
    const { player } = await createPlaying("a", "b");
    musicStore.schedule(player);
    player.queue.add(createTrack("c"));
    musicStore.schedule(player);
    await musicStore.flush();

    assert.equal(saved.length, 1);
    assert.deepEqual(titles(saved[0].tracks), ["a", "b", "c"]);
});

test("store: a destroyed player is not saved again", async () => {
    const { player } = await createPlaying("a");
    musicStore.schedule(player);
    await musicStore.remove(player.guildId);
    await musicStore.flush();
    assert.equal(saved.length, 0);
    assert.equal(removeCache.mock.callCount() > 0, true);
});

test("tracks survive being stored, including the previous format", () => {
    const track = createTrack("a");
    const stored = JSON.parse(JSON.stringify(serializeTrack(track))) as never;
    const legacy = JSON.parse(JSON.stringify({ ...track, kazagumo: null })) as never;

    for (const [restored] of [restoreTracks([stored]), restoreTracks([legacy])]) {
        assert.deepEqual([restored.title, restored.track, restored.length], ["a", "a", 60000]);
        assert.equal((restored.requester as { username: string }).username, "user");
    }
    assert.deepEqual(restoreTracks([null as never, {} as never]), []);
});

test("createBar: stays within the bar", async () => {
    const { player } = await createPlaying("a");
    for (const [position, index] of [[0, 0], [30000, 10], [60000, 19], [99999, 19]]) {
        Object.defineProperty(player, "position", { value: position, configurable: true });
        assert.equal([...musicPlayer.createBar(player).split("\n")[0]].indexOf("🔘") - 3, index);
    }
});
