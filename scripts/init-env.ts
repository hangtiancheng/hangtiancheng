import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const template = readFileSync(".env.example", "utf8");
const content = template.replace(/replace-with-[\w-]+/g, () =>
  randomBytes(32).toString("hex"),
);
try {
  writeFileSync(".env", content, { flag: "wx", mode: 0o600 });
} catch (error) {
  if (
    !(error instanceof Error) ||
    !("code" in error) ||
    error.code !== "EEXIST"
  )
    throw error;
  console.log(
    "Keeping existing .env. Compare with .env.example for missing keys.",
  );
}
