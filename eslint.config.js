import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Module boundaries from AGENTS.md §1.4, one lint block per folder. ESLint
 * replaces (does not merge) a rule's options across blocks, so each folder
 * gets exactly one no-restricted-imports entry built from this table.
 */
const NODE_BUILTINS = ["node:*", "fs", "path", "os", "url", "crypto", "child_process", "http"];
const BOUNDARIES = {
  schema: { forbid: ["parsers", "content", "engine", "client", "generator", "cli"] },
  parsers: { forbid: ["content", "engine", "client", "generator", "cli"] },
  content: { forbid: ["parsers", "engine", "client", "generator", "cli"] },
  engine: {
    forbid: ["parsers", "content", "client", "generator", "cli"],
    packages: ["preact", "preact/*", "zod", ...NODE_BUILTINS],
    browser: true,
  },
  client: {
    forbid: ["parsers", "content", "generator", "cli"],
    packages: ["zod", ...NODE_BUILTINS],
    browser: true,
  },
  // UI code grades only through the QuizGrader interface (AGENTS.md §1.7),
  // so a remote grader can replace the in-browser engine.
  "client/components": {
    forbid: ["parsers", "content", "generator", "cli"],
    packages: ["zod", ...NODE_BUILTINS],
    browser: true,
    noGrading: true,
  },
  generator: { forbid: ["client", "cli"] },
  cli: { forbid: ["client"] },
};

const GRADING_FUNCTIONS = [
  "gradeQuestion",
  "gradeSession",
  "checkQuestion",
  "completeSession",
  "QUESTION_GRADERS",
];

function moduleBoundaries() {
  return Object.entries(BOUNDARIES).map(([module, rule]) => {
    const patterns = [
      {
        // Relative imports only: "../engine", "../../content/compiler", ...
        regex: `^\\.{1,2}/(?:\\.\\./)*(?:${rule.forbid.join("|")})(?:/|$)`,
        message: `src/${module}/ must not import these modules (AGENTS.md §1.4).`,
      },
    ];
    if (rule.packages !== undefined) {
      patterns.push({
        group: rule.packages,
        message: `src/${module}/ runs in the browser: no Zod, Node built-ins${module === "engine" ? ", or Preact" : ""}.`,
      });
    }
    if (rule.browser === true) {
      patterns.push({
        // Runtime values only from the Zod-free constants.ts, or every Zod
        // schema ships to the browser (tests/client/bundle.test.ts).
        regex: "(^|/)schema(/(index|quiz|questions|config|compiled))?$",
        allowTypeImports: true,
        message:
          "Import runtime values from src/schema/constants (Zod-free); use `import type` for types.",
      });
    }
    if (rule.noGrading === true) {
      patterns.push({
        regex: "(^|/)engine(/.*)?$",
        importNames: GRADING_FUNCTIONS,
        message: "Grade through QuizGrader (src/client/grader.ts), not the engine directly.",
      });
    }
    const files = [`src/${module}/**/*.{ts,tsx}`];
    // A more specific entry (client/components) takes its files away from the parent.
    const nested = Object.keys(BOUNDARIES)
      .filter((other) => other.startsWith(`${module}/`))
      .map((other) => `src/${other}/**`);
    return {
      files,
      ...(nested.length === 0 ? {} : { ignores: nested }),
      rules: { "@typescript-eslint/no-restricted-imports": ["error", { patterns }] },
    };
  });
}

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
  ...moduleBoundaries(),
);
