/** 記錄使用者各指令的冷卻時間 */
export class Cooldowns {
    private readonly expireTimes = new Map<string, number>();

    /** 剩餘的冷卻時間 (毫秒), 已結束時為 0 */
    remaining(userId: string, command: string): number {
        const key = this.key(userId, command);
        const remaining = (this.expireTimes.get(key) ?? 0) - Date.now();

        if (remaining <= 0) {
            this.expireTimes.delete(key);
            return 0;
        }

        return remaining;
    }

    start(userId: string, command: string, duration: number): void {
        if (duration > 0) {
            this.expireTimes.set(this.key(userId, command), Date.now() + duration);
        }
    }

    /** 回傳是否有可清除的冷卻 */
    reset(userId: string, command: string): boolean {
        return this.expireTimes.delete(this.key(userId, command));
    }

    private key(userId: string, command: string): string {
        return `${userId}_${command}`;
    }
}
