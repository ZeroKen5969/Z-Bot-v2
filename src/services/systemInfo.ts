import { execFile } from "child_process";
import os from "os";
import { promisify } from "util";

const run = promisify(execFile);
const MAX_PROCESSES = 5;

interface ProcessUsage {
    name: string;
    pid: string;
    usage: number;
}

const toMB = (bytes: number) => (bytes / 1024 / 1024).toFixed(2);
const toPercent = (bytes: number) => (bytes / os.totalmem() * 100).toFixed(2);

/** tasklist /fo csv: "名稱","PID","工作階段","編號","1,234 K" */
export function parseTasklist(output: string): ProcessUsage[] {
    return output.split(/\r?\n/)
        .map((line) => line.slice(1, -1).split('","'))
        .filter((columns) => columns.length == 5)
        .map(([name, pid, , , memory]) => ({ name, pid, usage: Number(memory.replace(/\D/g, "")) * 1024 }));
}

/** ps -eo pid=,rss=,comm=: PID、記憶體 (KB)、名稱 */
export function parsePs(output: string): ProcessUsage[] {
    return [...output.matchAll(/^\s*(\d+)\s+(\d+)\s+(.+)$/gm)]
        .map(([, pid, memory, name]) => ({ name: name.trim(), pid, usage: Number(memory) * 1024 }));
}

export default {
    /** 記憶體使用量最高的程序 */
    async getProcesses() {
        const processes = process.platform == "win32"
            ? parseTasklist((await run("tasklist", ["/fo", "csv", "/nh"])).stdout)
            : parsePs((await run("ps", ["-eo", "pid=,rss=,comm="])).stdout);

        return processes
            .sort((x, y) => y.usage - x.usage)
            .slice(0, MAX_PROCESSES)
            .map(({ name, pid, usage }) => ({ name, pid, amount: toMB(usage), percent: toPercent(usage) }));
    },

    getMemoryInfo() {
        const total = os.totalmem();
        const free = os.freemem();
        const describe = (bytes: number) => ({ amount: toMB(bytes), percent: toPercent(bytes) });

        return { total: describe(total), usage: describe(total - free), free: describe(free) };
    },
};
