# Z-Bot

Discord bot：音樂播放、積分排行、AI 聊天與伺服器小工具。

## 開發

需要 Node.js 22.13 以上，音樂功能另需 Java 17 以上。

```sh
npm install
mkdir private
cp .env.example private/.env
cp config/bot.example.json private/bot.json
# 填入以上兩個檔案後
npm run lavalink   # 音樂功能，第一次會自動下載 Lavalink
npm run dev        # 另開一個終端機
```

| 指令 | 用途 |
|---|---|
| `npm run dev` | 直接執行 TypeScript |
| `npm run lavalink` | 下載並啟動 Lavalink |
| `npm run check` | 型別檢查、lint 與測試，提交前請執行 |
| `npm run build` / `npm start` | 編譯 / 執行編譯結果 |

本機請保留 `DEV_MODE=true`，避免與線上的 bot 重複執行排程，伺服器上會強制關閉。

只在本機使用的值（例如測試用 bot 的 `BOT_TOKEN`）寫在 `.env.local`，會取代 `private/.env` 的同名項目。以 Ctrl+C 結束時會移除測試用 bot 的斜線指令，避免與線上的 bot 混淆。

## 設定

設定放在 `private/`，不在這個 repo 裡，需自行建立：

| 檔案 | 內容 |
|---|---|
| `private/.env` | 機密與環境差異，項目說明見 `.env.example` |
| `private/bot.json` | 伺服器、頻道、使用者 ID 與 AI 人設，格式見 `config/bot.example.json` |
| `private/assets/` | 選填，卡片功能的圖片與字型，路徑設定於 `bot.json` 的 `loveCard` |

啟動時會檢查格式，錯誤時列出位置並停止啟動。不認識的項目只會警告。

`/gear` 需要另外架設 wwm-toolbox 服務（有自己的 repo 與自動部署），並以 `WWM_TOOLBOX_URL` 指定位址。

## 結構

```
src/
  app.ts       啟動與組裝
  core/        框架：指令分派、權限、排程、設定、紀錄、關機處理
  commands/    指令，一個檔案一個，自動載入
  events/      Discord 事件，自動載入
  tasks/       排程，自動載入
  services/    功能邏輯與外部服務
  database/    資料存取
  utils/       通用工具
test/          測試，不需連線至任何外部服務
lavalink/      Lavalink 設定與下載
deploy/oci/    伺服器安裝與部署
```

新增指令：在 `src/commands/` 建立檔案並 `export default { ... } satisfies Command`，名稱或別名重複時會拒絕啟動。

## 部署

推送至 `master` 後，GitHub Actions 先執行所有檢查，通過才部署。伺服器需為 Ubuntu，缺少的 Node.js、Java 與 Lavalink 會自動安裝。

程式與設定放在兩個 repo，各自 push 後自動部署：

| repo | 內容 | 部署時 |
|---|---|---|
| 這個 repo | 程式 | 檢查與測試通過後更新，並重新啟動 bot |
| 設定 repo（私人，本機放在 `private/`） | `.env`、`bot.json`、`assets/` | 檢查格式後更新，bot 無法啟動時還原成上一版 |

兩邊同時部署時會依序執行。新功能需要新的設定項目時，先 push 設定，再 push 程式。

首次部署：

1. 建立部署專用的 SSH 金鑰，並加入伺服器：

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/zbot_deploy -N "" -C zbot-deploy
   ssh-copy-id -i ~/.ssh/zbot_deploy.pub root@伺服器位址
   ```

2. 在 repo 的 Settings → Secrets and variables → Actions 新增：

   | 名稱 | 內容 |
   |---|---|
   | `OCI_HOST` | 伺服器位址 |
   | `OCI_SSH_KEY` | `~/.ssh/zbot_deploy` 的完整內容 |
   | `OCI_KNOWN_HOSTS` | `ssh-keyscan 伺服器位址` 的輸出，未提供時於部署時取得 |
   | `OCI_USER`、`OCI_SSH_PORT` | 選填，預設為 `root`、`22` |

3. 將 `private/` 的內容放到伺服器的 `/opt/z-bot/private/`，或由設定 repo 的 workflow 上傳。
4. 推送至 `master`。

部署紀錄不包含 bot 的紀錄，公開 repo 時不會洩漏內容。

伺服器上的服務為 `z-bot` 與 `z-bot-lavalink`，以 `journalctl -u z-bot -f` 查看紀錄。

## 授權

程式碼以 [MIT](LICENSE) 授權。`res/font/GreatVibes-Regular.ttf` 以 [SIL Open Font License](res/font/OFL.txt) 授權。
