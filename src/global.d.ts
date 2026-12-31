import type Discord from "discord.js";
import type { Kazagumo } from "kazagumo";
import type { CommandRegistry } from "./core/commandRegistry";
import type { Cooldowns } from "./core/cooldowns";

declare global {
    interface BotServices {
        prefix: string;
        commands: CommandRegistry;
        cooldowns: Cooldowns;
        toggles: Map<string, boolean>;
        manager: Kazagumo;
    }

    type ZClient = Discord.Client<true> & BotServices;

    type ZChatInputCommandInteraction = Discord.ChatInputCommandInteraction<"cached"> & {
        author: Discord.User;
    };

    type InteractionMessage = Discord.Message<true> | ZChatInputCommandInteraction;
}
