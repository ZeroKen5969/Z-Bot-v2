// 本機開發用: 下載並啟動 Lavalink, 以 npm run lavalink 執行
import { spawn } from "node:child_process";
import "./download.mjs";

spawn("java", ["-Xmx512m", "-jar", "Lavalink.jar"], { cwd: import.meta.dirname, stdio: "inherit" })
    .on("error", (error) => console.error("Unable to start Java 17+:", error.message))
    .on("exit", (code) => process.exit(code ?? 0));
