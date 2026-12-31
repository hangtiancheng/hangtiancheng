import {
  type Data,
  type Repository,
  type Languages,
  validData,
  validRepoName,
} from "./model.ts";
const CONCURRENCY = 4;
export async function collect(
  user: string,
  token: string,
  signal: AbortSignal,
  progress: (value: string) => void,
  skipForks: boolean,
  skipArchived: boolean,
): Promise<Data> {
  const controller = new AbortController();
  const requestSignal = AbortSignal.any([controller.signal, signal]);
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (token) headers.Authorization = "Bearer " + token;
  async function gh<T>(path: string): Promise<T> {
    const res = await fetch("https://api.github.com" + path, {
      headers,
      signal: AbortSignal.any([requestSignal, AbortSignal.timeout(20000)]),
    });
    if (
      res.status === 429 ||
      (res.status === 403 &&
        (res.headers.get("x-ratelimit-remaining") === "0" ||
          res.headers.has("retry-after")))
    ) {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      throw new Error(
        "GitHub API rate limit reached. Try again " +
          (reset
            ? "after " + new Date(reset * 1000).toLocaleTimeString()
            : "later") +
          " or use an API token.",
      );
    }
    if (res.status === 401)
      throw new Error("GitHub rejected the token. Clear or replace it.");
    if (res.status === 404 && path === "/users/" + user)
      throw new Error("GitHub user not found.");
    if (!res.ok)
      throw new Error(
        "GitHub API error " +
          res.status +
          " for " +
          path +
          ". Refresh to retry.",
      );
    return res.json();
  }
  try {
    const profile = await gh<Data["profile"]>("/users/" + user);
    const names = new Set<string>();
    const seen = new Set<string>();
    for (let page = 1; ; page++) {
      progress("Fetching repositories… " + page);
      const batch = await gh<
        { name: string; fork: boolean; archived: boolean }[]
      >(
        "/users/" +
          user +
          "/repos?per_page=100&type=owner&sort=full_name&page=" +
          page,
      );
      const previousCount = seen.size;
      for (const r of batch) {
        if (typeof r?.name !== "string" || !validRepoName(r.name))
          throw new Error("Invalid repository name in GitHub response.");
        seen.add(r.name);
        if ((!skipForks || !r.fork) && (!skipArchived || !r.archived))
          names.add(r.name);
      }
      if (batch.length < 100) break;
      if (seen.size === previousCount)
        throw new Error("GitHub returned a repeated page. Refresh to retry.");
    }
    const repos: Repository[] = [];
    const queue = names.values();
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, names.size) }, async () => {
        for (const name of queue) {
          requestSignal.throwIfAborted();
          const langs = await gh<Languages>(
            "/repos/" + user + "/" + encodeURIComponent(name) + "/languages",
          );
          requestSignal.throwIfAborted();

          repos.push({ name, langs });
          progress("Scanning languages… " + repos.length + "/" + names.size);
        }
      }),
    );
    repos.sort((a, b) => a.name.localeCompare(b.name));
    const data = { profile, repos };
    if (!validData(data)) throw new Error("Invalid GitHub response.");
    return data;
  } finally {
    controller.abort();
  }
}
