import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "bin/**",
      "client/**",
      "lib/**",
      "docs-site/**",
      "coverage/**",
      "node_modules/**",
      "test-results/**",
      "playwright-report/**",
      "blob-report/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.mjs"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      // With verbatimModuleSyntax, `import { type X } from "m"` still runs "m".
      "@typescript-eslint/no-import-type-side-effects": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Browser code: runtime values may come only from the Zod-free
    // src/schema/constants.ts, or every Zod schema ships to the browser.
    files: ["src/engine/**/*.ts", "src/client/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [{ name: "zod", message: "Zod must not reach the browser bundle." }],
          patterns: [
            {
              regex: "(^|/)schema(/(index|quiz|questions|config|compiled))?$",
              allowTypeImports: true,
              message:
                "Import runtime values from src/schema/constants (Zod-free); use `import type` for types.",
            },
          ],
        },
      ],
    },
  },
);
