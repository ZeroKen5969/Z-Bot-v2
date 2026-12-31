import fs from "fs";
import path from "path";

/** 載入資料夾內 (含子資料夾) 所有模組的 default export, 依路徑排序以確保順序固定 */
export function loadModules<T>(dir: string): T[] {
    return fs.readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((file) => /\.(js|ts)$/.test(file) && !file.endsWith(".d.ts"))
        .sort()
        .map((file) => {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const loaded = require(path.join(dir, file)) as { default?: T };
            if (!loaded.default) {
                throw new Error(`Module has no default export: ${file}`);
            }
            return loaded.default;
        });
}
