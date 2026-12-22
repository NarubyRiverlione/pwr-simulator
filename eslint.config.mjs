import eslint from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import eslintConfigPrettier from "eslint-config-prettier/flat"

// ADR 0001: the engine knows nothing about React or the operator board
const ENGINE_FORBIDDEN = [
  { group: ["react", "react-dom", "react-dom/*", "react/*", "react-router*"], message: "The engine has no React (ADR 0001)." },
  { group: ["**/board", "**/board/**"], message: "The engine knows nothing about the board (ADR 0001)." },
]

export default tseslint.config(
  { ignores: ["dist", "coverage", "node_modules", "**/*.config.*"] },

  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "no-undef": "error",
    },
  },
  {
    files: ["src/engine/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: ENGINE_FORBIDDEN }] },
  },
  {
    files: ["sim/**/*.ts", "scripts/**/*.ts"],
    languageOptions: { globals: globals.node },
  },
  eslintConfigPrettier,
)
