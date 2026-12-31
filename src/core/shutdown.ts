import { logger } from "./logger";

const SHUTDOWN_TIMEOUT = 10 * 1000;

/** 註冊結束處理: 收到停止訊號時依序清理, 未預期的例外則清理後以錯誤碼結束, 由 systemd 重啟 */
export function registerShutdown(steps: Record<string, () => Promise<unknown>>): void {
    let isStopping = false;

    async function shutdown(reason: string, exitCode: number): Promise<void> {
        if (isStopping) return;
        isStopping = true;

        logger.info(`Shutting down: ${reason}`);
        setTimeout(() => {
            logger.error("Shutdown timed out");
            process.exit(1);
        }, SHUTDOWN_TIMEOUT).unref();

        for (const [name, step] of Object.entries(steps)) {
            try {
                await step();
            } catch (error) {
                logger.error(`Shutdown step failed: ${name}`, error);
            }
        }

        process.exit(exitCode);
    }

    process.once("SIGTERM", () => void shutdown("SIGTERM", 0));
    process.once("SIGINT", () => void shutdown("SIGINT", 0));

    process.on("uncaughtException", (error) => {
        logger.error("Uncaught exception", error);
        void shutdown("uncaught exception", 1);
    });

    // 單一操作失敗 (例如訊息已被刪除) 不應使整個 bot 停止
    process.on("unhandledRejection", (reason) => {
        logger.error("Unhandled rejection", reason);
    });
}
