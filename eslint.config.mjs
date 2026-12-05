import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import coreWebVitals from "eslint-config-next/core-web-vitals";

const __dirname = dirname(fileURLToPath(import.meta.url));

const config = [
  ...coreWebVitals,
  {
    ignores: [
      ".next/**",
      ".next-verify/**",
      "node_modules/**",
      "android/**",
      "public/sw.js",
      "docs/**",
    ],
  },
  {
    settings: {
      next: {
        rootDir: __dirname,
      },
    },
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", caughtErrors: "none" }],
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default config;
