import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const shared = [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Nada de `any` (convención del repo).
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
];

/** Backend y scripts de Node. */
export const node = [
  ...shared,
  {
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
];

/** Apps React (Vite). */
export const react = [
  ...shared,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: { globals: globals.browser },
    rules: reactHooks.configs.recommended.rules,
  },
];
