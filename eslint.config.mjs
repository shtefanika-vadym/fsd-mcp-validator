import js from "@eslint/js";
import prettierConfig from "eslint-config-prettier";
import prettier from "eslint-plugin-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist", "node_modules", "*.config.mjs"],
  },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      prettierConfig,
    ],
    files: ["src/**/*.ts"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.node,
      parser: tseslint.parser,
      parserOptions: {
        project: "./tsconfig.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      prettier: prettier,
    },
    rules: {
      "prettier/prettier": "error",

      // TypeScript rules
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports" },
      ],
      "@typescript-eslint/no-unnecessary-condition": "error",
      "@typescript-eslint/prefer-function-type": "error",
      "@typescript-eslint/no-explicit-any": "warn",

      // General code quality
      "no-param-reassign": [
        "error",
        {
          props: false,
        },
      ],
      "no-console": [
        "error",
        { allow: ["error", "warn", "info", "debug"] },
      ],
      "no-else-return": ["error", { allowElseIf: false }],
      curly: "off", // Allow flexible brace style
      eqeqeq: ["error", "always"],
      "no-case-declarations": "error",
      "prefer-arrow-callback": "off", // Allow named functions
      "max-depth": ["warn", { max: 5 }], // More reasonable for complex parsers

      // Arrow functions and style
      "arrow-body-style": "off",
      "func-style": ["error", "declaration", { allowArrowFunctions: true }],
    },
  },
  {
    files: ["*.ts", "*.config.ts"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.node,
      parser: tseslint.parser,
    },
    plugins: {
      prettier: prettier,
    },
    rules: {
      "prettier/prettier": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
);
