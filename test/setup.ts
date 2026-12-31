// 測試不連線至任何外部服務, 只提供能通過檢查的假設定
Object.assign(process.env, {
    BOT_TOKEN: "test", BOT_PREFIX: "!",
    DB_USER: "u", DB_PASS: "p", DB_HOST: "localhost/", XDB_URI: "mongodb://localhost/",
    LAVALINK_PASSWORD: "test", GENSHIN_COOKIE_KEY: "0".repeat(32), LOG_LEVEL: "error", GEMINI_SECRET: "",
    BOT_CONFIG: "config/bot.example.json",
});
