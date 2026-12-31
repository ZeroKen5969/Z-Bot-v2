import path from "path";
import Discord from "discord.js";
import { CommandRegistry } from "./core/commandRegistry";
import { Cooldowns } from "./core/cooldowns";
import { getEnv } from "./core/env";
import { loadModules } from "./core/loader";
import { logger } from "./core/logger";
import { Scheduler } from "./core/scheduler";
import { registerShutdown } from "./core/shutdown";
import type { Command, EventHandler, Task } from "./core/types";
import { closeAll, connectAll } from "./database/client";
import { createMusicManager } from "./services/music";
import musicStore from "./services/musicStore";

function createClient(): ZClient {
    const { GatewayIntentBits: Intents, Partials } = Discord;

    const client = new Discord.Client({
        intents: [
            Intents.Guilds,
            Intents.GuildMembers,
            Intents.GuildMessages,
            Intents.GuildMessageReactions,
            Intents.GuildVoiceStates,
            Intents.DirectMessages,
            Intents.MessageContent,
        ],
        partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User],
        allowedMentions: { parse: ["users", "roles"], repliedUser: true }, // 不允許標記所有人
    });

    const services: Omit<BotServices, "manager"> = {
        prefix: getEnv().BOT_PREFIX,
        commands: new CommandRegistry(loadModules<Command>(path.join(__dirname, "commands"))),
        cooldowns: new Cooldowns(),
        toggles: new Map(),
    };

    const bot = Object.assign(client, services) as unknown as ZClient;
    return Object.assign(bot, { manager: createMusicManager(bot) });
}

function registerEvents(client: ZClient): void {
    for (const event of loadModules<EventHandler>(path.join(__dirname, "events"))) {
        const listener = (...args: unknown[]) => {
            event.execute(client, ...args).catch((error: unknown) => logger.error(`Event failed: ${event.name}`, error));
        };

        if (event.once) {
            client.once(event.name, listener);
        } else {
            client.on(event.name, listener);
        }
    }
}

async function main(): Promise<void> {
    const env = getEnv();
    const client = createClient();
    const scheduler = new Scheduler(client);

    registerEvents(client);
    registerShutdown({
        scheduler: () => scheduler.stop(),
        music: () => musicStore.flush(),
        // 測試用的 bot 離線後, 選單不應留下與線上 bot 同名但沒有回應的指令
        slashCommands: async () => {
            if (env.DEV_MODE && client.isReady()) {
                await client.rest.put(Discord.Routes.applicationCommands(client.user.id), { body: [] });
            }
        },
        discord: () => client.destroy(),
        database: () => closeAll(),
    });

    await connectAll();
    logger.info("Database connected");

    await client.login(env.BOT_TOKEN);

    if (env.DEV_MODE) {
        logger.warn("DEV_MODE is on, scheduled tasks are disabled");
    } else {
        const tasks = loadModules<Task>(path.join(__dirname, "tasks"));
        scheduler.start(tasks.filter(({ enabled }) => enabled != false));
    }
}

main().catch((error: unknown) => {
    logger.error("Unable to start", error);
    process.exit(1);
});
