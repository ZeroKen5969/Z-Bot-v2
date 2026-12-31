import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
    { ignores: ["built/", "node_modules/"] },
    eslint.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: { projectService: { allowDefaultProject: ["eslint.config.mjs", "lavalink/*.mjs"] }, tsconfigRootDir: import.meta.dirname },
        },
        rules: {
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^(_|client$|msg$|args$)" }],
            "@typescript-eslint/switch-exhaustiveness-check": ["error", { considerDefaultExhaustiveForUnions: true }],
            "semi": "error",
        },
    },
    {
        files: ["**/*.mjs"],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: { globals: { process: "readonly", console: "readonly", fetch: "readonly", AbortSignal: "readonly", Buffer: "readonly" } },
    },
    {
        files: ["test/**"],
        rules: {
            "@typescript-eslint/no-floating-promises": "off", // node:test 的 test() 不需等待
            "@typescript-eslint/require-await": "off",
        },
    },
);
