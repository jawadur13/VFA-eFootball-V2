import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/*
  The floor for text size (spec D10): nothing smaller than `text-small` (13 px).
  `text-[9px]`…`text-[12px]` and `text-xs` (12 px) are caught in any string or
  template literal — a className, a cn() argument, a cva() map — with or
  without a variant prefix (`sm:text-[11px]`).
*/
const TINY_TEXT = String.raw`/(^|[\s:"'\x60])text-(\[(9|10|11|12)px\]|xs)(?![\w-])/`;
const TINY_TEXT_MESSAGE =
  "Text below 13px is not allowed. Use `text-small` (13px) or `text-[13px]`.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=${TINY_TEXT}]`, message: TINY_TEXT_MESSAGE },
        { selector: `TemplateElement[value.raw=${TINY_TEXT}]`, message: TINY_TEXT_MESSAGE },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local agent worktrees and their notes (git-excluded scratch).
    ".claude/**",
    ".superpowers/**",
  ]),
]);

export default eslintConfig;
