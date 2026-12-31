import type { Config } from "prettier";

const config: Config = {
  tailwindStylesheet: "./src/styles/globals.css",
  plugins: ["prettier-plugin-tailwindcss"],
};

export default config;
