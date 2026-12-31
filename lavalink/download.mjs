// 下載 Lavalink 與外掛並核對 SHA-256, 已有正確檔案時略過
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const FILES = [{
    file: "Lavalink.jar",
    url: "https://github.com/lavalink-devs/Lavalink/releases/download/4.1.1/Lavalink.jar",
    sha256: "651ff960381bce202a391f1f7b1dda333c9b3e62f2fca386b4d335d998ffb6d8",
}, {
    // 版本需與 application.yml 一致
    file: "plugins/youtube-plugin-1.13.4.jar",
    url: "https://maven.lavalink.dev/releases/dev/lavalink/youtube/youtube-plugin/1.13.4/youtube-plugin-1.13.4.jar",
    sha256: "918792314c75a95b480f0173b03bba0ce152b280f8336abd46e5167b289feb7a",
}];

const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");

for (const { file, url, sha256 } of FILES) {
    const target = path.join(import.meta.dirname, file);

    if (fs.existsSync(target) && hash(fs.readFileSync(target)) == sha256) {
        console.log(`${file}: up to date`);
        continue;
    }

    console.log(`${file}: downloading`);
    const response = await fetch(url, { signal: AbortSignal.timeout(5 * 60 * 1000) });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);

    const data = Buffer.from(await response.arrayBuffer());
    if (hash(data) != sha256) throw new Error(`${file}: SHA-256 mismatch, the file was not saved`);

    // 移除同外掛的舊版本, 避免同時載入
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (path.dirname(file) == "plugins") {
        const name = path.basename(file).replace(/-[\d.]+\.jar$/, "-");
        fs.readdirSync(path.dirname(target)).filter((old) => old.startsWith(name)).forEach((old) => fs.rmSync(path.join(path.dirname(target), old)));
    }

    // 完成後才換上正式檔名, 避免中斷時留下不完整的檔案
    fs.writeFileSync(`${target}.tmp`, data);
    fs.renameSync(`${target}.tmp`, target);
}
