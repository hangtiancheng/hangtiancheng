import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aggregate,
  validData,
  type Data,
} from "../src/features/language-stats/model.ts";
import { fmtBytes, pct } from "../src/features/language-stats/format.ts";
import { collect } from "../src/features/language-stats/github.ts";

const profile = { name: null, avatar_url: "" };
test("count empty repositories, ignore zero byte languages and sort by bytes", () => {
  const data: Data = {
    profile,
    repos: [
      { name: "empty", langs: {} },
      { name: "one", langs: { Shell: 24, C: 0 } },
      { name: "two", langs: { Shell: 1000, Go: 1025 } },
    ],
  };
  const result = aggregate(data, "user");
  assert.deepEqual(result.languages, [
    { name: "Go", bytes: 1025 },
    { name: "Shell", bytes: 1024 },
  ]);
  assert.equal(result.repoCount, 3);
  assert.equal(result.repos[0].url, "https://github.com/user/two");
  assert.equal(result.totalBytes, 2049);
  assert.equal(fmtBytes(1024), "1.00 KiB");
  assert.equal(pct(1, 0), "0%");
  for (const bytes of [-1, 1.25, Infinity, NaN])
    assert.ok(
      !validData({ profile, repos: [{ name: "test", langs: { Go: bytes } }] }),
    );
  for (const name of ["..", ".", "https://example.org", "a/b"])
    assert.ok(!validData({ profile, repos: [{ name, langs: {} }] }));
});
test("abort pending requests after a language request fails", async (t) => {
  let cancelled = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      if (url.endsWith("/users/test")) return Response.json(profile);
      if (url.includes("/repos?"))
        return Response.json(
          Array.from({ length: 8 }, (_, i) => ({ name: "repo" + i })),
        );
      if (url.includes("/repo0/")) return new Response(null, { status: 503 });
      return new Promise((_, reject) =>
        options.signal!.addEventListener("abort", () => {
          cancelled++;
          reject(options.signal!.reason);
        }),
      );
    },
  );
  await assert.rejects(
    collect("test", "", new AbortController().signal, () => {}, true, true),
    /503/,
  );
  assert.equal(cancelled, 3);
});
test("fail on a repeated full page instead of exhausting the API quota", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) =>
    Response.json(
      url.includes("/repos?")
        ? Array.from({ length: 100 }, (_, i) => ({ name: "r" + i }))
        : profile,
    ),
  );
  await assert.rejects(
    collect("test", "", new AbortController().signal, () => {}, true, true),
    /repeated page/,
  );
  assert.equal(fetch.mock.callCount(), 3);
});
