import { logger } from "./logger";
import type { Task } from "./types";

export class Scheduler {
    private readonly timers: NodeJS.Timeout[] = [];
    private readonly running = new Map<string, Promise<void>>();

    constructor(private readonly client: ZClient) { }

    start(tasks: Iterable<Task>): void {
        for (const task of tasks) {
            this.timers.push(setInterval(() => void this.run(task), task.interval));
            logger.info(`Task scheduled: ${task.name}, every ${task.interval / 1000}s`);
        }
    }

    /** 執行一次, 前一次尚未結束時略過, 失敗只記錄而不影響其他排程 */
    async run(task: Task): Promise<void> {
        if (this.running.has(task.name)) {
            logger.warn(`Task skipped, still running: ${task.name}`);
            return;
        }

        const job = (async () => task.execute(this.client))()
            .catch((error: unknown) => logger.error(`Task failed: ${task.name}`, error))
            .finally(() => this.running.delete(task.name));

        this.running.set(task.name, job);
        await job;
    }

    /** 停止排程, 並等待執行中的工作結束 */
    async stop(): Promise<void> {
        this.timers.splice(0).forEach(clearInterval);
        await Promise.all(this.running.values());
    }
}
