import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { once } from "node:events";
import { createPreviewServer } from "../scripts/serve.ts";
for (const store of ["mobx", "jotai"]) {
  test(`${store} mobile, theme, paging, filters, cache, token lifecycle and API errors`, (t) =>
    checkDashboard(t, store));
}

async function checkDashboard(t: TestContext, store: string) {
  const server = createPreviewServer().listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  const url = origin + "/?store=" + store;
  for (const path of [
    "/language-stats.html",
    "/.env",
    "/docker-compose.yml",
    "/volumes/",
    "/package.json",
  ]) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
  const browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: "chrome" },
  );
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let status = 200,
    requests = 0,
    auth = "",
    empty = false;
  await page.route("https://api.github.com/**", async (route) => {
    requests++;
    auth = route.request().headers().authorization ?? "";
    const u = new URL(route.request().url());
    if (u.pathname.endsWith("/languages"))
      return route.fulfill({ status, json: { TypeScript: 1024, Shell: 512 } });
    if (!u.pathname.endsWith("/repos"))
      return route.fulfill({
        json: { name: "Long".repeat(10), avatar_url: "" },
      });
    const first = Array.from({ length: 100 }, (_, i) => ({
      name: "repo" + i,
      fork: i > 1,
      archived: i === 1,
    }));
    await route.fulfill({
      json: empty
        ? []
        : u.searchParams.get("page") === "1"
          ? first
          : [{ name: "a".repeat(100) }],
    });
  });
  const done = () => page.waitForSelector("#refresh:enabled");
  await page.goto(origin);
  await page.evaluate(() => localStorage.setItem("gh-lang-stats-token", "old"));
  await done();
  await page.goto(url);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("gh-lang-stats-token")),
    null,
  );
  await done();
  const chunks = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => new URL(entry.name).pathname),
  );
  assert.deepEqual(
    chunks
      .filter((path) => /\/(mobx|jotai)-page\./.test(path))
      .map((path) => path.split(".")[0]),
    ["/assets/" + store + "-page"],
  );
  assert.equal(await page.textContent("#stat-repos"), "2");
  assert.equal(await page.textContent("#stat-size"), "3.00 KiB");
  await page.waitForSelector("#repos a");
  assert.equal(await page.locator("#repos a").count(), 2);
  const row = page.getByRole("button", {
    name: "Language breakdown for repo0",
  });
  await row.click();
  assert.equal(await row.getAttribute("aria-expanded"), "true");
  await row.click();
  await page.getByRole("button", { name: "Dark theme" }).click();
  await page.reload();
  await done();
  assert.equal(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    ),
    "dark",
  );
  await page.getByRole("button", { name: "Light theme" }).click();
  assert.equal(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    ),
    "light",
  );
  await page.getByRole("button", { name: "System theme" }).click();

  await page.waitForSelector(".recharts-sector");
  await page.click("#legend button");
  assert.equal(await page.textContent("#donut"), "1.00 KiB");
  await page.click("#legend button:last-child");
  assert.equal(await page.textContent("#donut"), "0 B");
  await page.reload();
  await done();
  assert.equal(requests, 5);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForSelector('link[href="./h-icon.svg"][media="all"]', {
    state: "attached",
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.click("#token-toggle");
  await page.waitForSelector("#token-input");
  for (const width of [320, 375, 430, 640, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
  }
  await page.fill("#token-input", "test-only");
  await page.press("#token-input", "Enter");
  await done();
  assert.equal(auth, "Bearer test-only");
  assert.ok(
    !(await page.evaluate(() =>
      JSON.stringify(localStorage).includes("test-only"),
    )),
  );
  await page.click("#token-toggle");
  await page.click("#token-clear");
  await done();
  assert.equal(auth, "");
  await page.getByRole("checkbox", { name: "Skip archived" }).uncheck();
  await done();
  assert.equal(await page.textContent("#stat-repos"), "3");
  for (status of [404, 429, 500]) {
    await page.click("#refresh");
    await done();
    assert.match(
      await page.innerText("#banner"),
      status === 429 ? /rate limit/ : new RegExp(String(status)),
    );
    assert.equal(await page.innerText("#stat-repos"), "–");
  }
  status = 200;
  await page.evaluate(() =>
    localStorage.setItem(
      "stats-v2:hangtiancheng:true:true",
      JSON.stringify({
        ts: Date.now(),
        data: {
          profile: { name: "abc", avatar_url: "" },
          repos: [{ name: "oops", langs: { bad: -1 } }],
        },
      }),
    ),
  );
  await page.reload();
  await done();
  assert.equal(await page.textContent("#stat-repos"), "2");
  await page.getByRole("checkbox", { name: "Skip forks" }).uncheck();
  await done();
  assert.equal(await page.textContent("#stat-repos"), "100");
  assert.equal(await page.locator("#repos a").count(), 12);
  empty = true;
  status = 200;
  await page.click("#refresh");
  await done();
  assert.equal(await page.innerText("#stat-repos"), "0");
  await page.goto(url + "&user=%2F");
  await page.waitForSelector("#banner");
  assert.match(await page.innerText("#banner"), /Invalid/);
  assert.deepEqual(errors, []);
}
