import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Báo lỗi khi sử dụng biến chưa được định nghĩa
      "no-undef": "error",
      // Báo lỗi khi import nhưng không sử dụng
      "no-unused-vars": ["warn", { 
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_" 
      }],
    }
  },
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "react/jsx-no-undef": "error",
      "react/react-in-jsx-scope": "off",
    },
  },
  {
    files: ["**/*.cjs"],
    languageOptions: {
      globals: { __dirname: "readonly", setImmediate: "readonly" },
    },
  },
]);

export default eslintConfig;
