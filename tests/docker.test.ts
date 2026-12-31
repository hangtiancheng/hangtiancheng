import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  copyFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseEnv } from "node:util";

interface Service {
  image: string;
  restart: string;
  logging: { driver: string; options: Record<string, string> };
  ports?: { host_ip: string }[];
  volumes?: {
    type: string;
    target: string;
    source?: string;
    read_only?: boolean;
  }[];
  depends_on?: Record<string, { condition: string }>;
  healthcheck?: unknown;
}
function config(...args: string[]): Record<string, Service> {
  return JSON.parse(
    execFileSync(
      "docker",
      [
        "compose",
        "--env-file",
        "/dev/null",
        "-f",
        "docker-compose.yml",
        ...args,
        "config",
        "--format",
        "json",
      ],
      {
        encoding: "utf8",
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
      },
    ),
  ).services;
}
test("default, profiles and disk budgets", () => {
  assert.deepEqual(Object.keys(config()), ["nginx"]);
  for (const profile of [
    "db",
    "tracing",
    "vector",
    "messaging",
    "monitoring",
    "tools",
  ])
    assert.ok(Object.keys(config("--profile", profile)).length > 1);
  const all = config("--profile", "*");
  const tmp = config("-f", "docker/ephemeral.yml", "--profile", "*");
  assert.equal(Object.keys(all).length, 20);
  assert.equal(all.mc.image, all.minio.image);
  for (const [name, svc] of Object.entries(all)) {
    assert.equal(svc.restart, "no", name);
    assert.equal(svc.logging.driver, "local");
    assert.equal(svc.logging.options["max-size"], "256k");
    assert.equal(svc.logging.options["max-file"], "2");
    for (const p of svc.ports ?? []) assert.equal(p.host_ip, "127.0.0.1");
    for (const v of svc.volumes ?? []) {
      if (v.source?.startsWith(resolve("docker") + "/")) {
        assert.ok(existsSync(v.source));
        assert.ok(v.read_only);
      }
      if (
        v.source?.startsWith(resolve("volumes") + "/") &&
        !["nginx", "ubuntu22", "ubuntu24", "nix"].includes(name)
      ) {
        assert.equal(
          tmp[name].volumes?.find((m) => m.target === v.target)?.type,
          "tmpfs",
          name,
        );
      }
    }
    for (const [dep, { condition }] of Object.entries(svc.depends_on ?? {})) {
      assert.ok(all[dep]);
      if (condition === "service_healthy") assert.ok(all[dep].healthcheck);
    }
  }
  assert.equal(
    all.clickhouse.depends_on?.["check-tracing"].condition,
    "service_completed_successfully",
  );
});
test("generate fresh credentials, preserve existing files and reject incomplete tracing", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "htc-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  copyFileSync(".env.example", join(cwd, ".env.example"));
  const init = () =>
    execFileSync(process.execPath, [resolve("scripts/init-env.ts")], { cwd });
  init();
  const path = join(cwd, ".env");
  const data = readFileSync(path, "utf8");
  assert.equal(statSync(path).mode & 0o777, 0o600);
  init();
  assert.equal(readFileSync(path, "utf8"), data);
  const env = parseEnv(data);
  const check = (vars: NodeJS.ProcessEnv) =>
    spawnSync("sh", ["docker/check-tracing.sh"], {
      env: { PATH: process.env.PATH, ...vars },
    }).status;
  assert.equal(check(env), 0);
  assert.equal(check(parseEnv(readFileSync(".env.example", "utf8"))), 1);
  for (const key of Object.keys(env).filter((k) =>
    /^LANGFUSE_(SALT|NEXTAUTH_SECRET|ENCRYPTION_KEY|CLICKHOUSE_PASSWORD|USER_PASSWORD|USER_EMAIL|PUBLIC_KEY|SECRET_KEY)$/.test(
      k,
    ),
  )) {
    assert.equal(check({ ...env, [key]: "" }), 1, key);
  }
  assert.equal(check({ ...env, LANGFUSE_ENCRYPTION_KEY: "z".repeat(64) }), 1);
});
