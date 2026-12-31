import { inspect } from "util";

const Levels = { debug: 10, info: 20, warn: 30, error: 40 } as const;
export type LogLevel = keyof typeof Levels;

function format(detail: unknown): string {
    if (detail instanceof Error) return detail.stack ?? detail.message;
    return typeof detail == "string" ? detail : inspect(detail, { depth: 4, breakLength: Infinity });
}

function write(level: LogLevel, message: string, details: unknown[]): void {
    const threshold = Levels[process.env.LOG_LEVEL as LogLevel] ?? Levels.info;
    if (Levels[level] < threshold) return;

    const line = [new Date().toISOString(), level.toUpperCase().padEnd(5), message, ...details.map(format)].join(" ");
    (level == "error" || level == "warn" ? process.stderr : process.stdout).write(`${line}\n`);
}

export const logger = {
    debug: (message: string, ...details: unknown[]) => write("debug", message, details),
    info: (message: string, ...details: unknown[]) => write("info", message, details),
    warn: (message: string, ...details: unknown[]) => write("warn", message, details),
    error: (message: string, ...details: unknown[]) => write("error", message, details),
};
