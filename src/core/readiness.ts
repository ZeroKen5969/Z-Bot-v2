import fs from "fs";
import path from "path";

/** 通知部署腳本 bot 已登入, systemd 會在 bot 停止時移除此檔案, 本機執行時不需要 */
export function reportReady(): void {
    const directory = process.env.RUNTIME_DIRECTORY;
    if (directory) fs.writeFileSync(path.join(directory, "ready"), "");
}
