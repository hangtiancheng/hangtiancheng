export type Languages = Record<string, number>;
export interface Repository {
  name: string;
  langs: Languages;
}
export interface Data {
  profile: { name: string | null; avatar_url: string };
  repos: Repository[];
}
function validLanguages(value: unknown): value is Languages {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((n) => Number.isSafeInteger(n) && n >= 0)
  );
}
export function validRepoName(name: string) {
  return /^[a-z0-9_.-]+$/i.test(name) && name !== "." && name !== "..";
}
export function validData(data: Data) {
  return (
    data?.profile &&
    (data.profile.name === null || typeof data.profile.name === "string") &&
    typeof data.profile.avatar_url === "string" &&
    Array.isArray(data.repos) &&
    data.repos.every(
      (r) =>
        typeof r?.name === "string" &&
        validRepoName(r.name) &&
        validLanguages(r.langs),
    )
  );
}

export function aggregate(data: Data, user: string) {
  const totals = new Map<string, number>();
  let totalBytes = 0;
  for (const r of data.repos) {
    for (const [lang, bytes] of Object.entries(r.langs)) {
      if (!bytes) continue;
      totals.set(lang, (totals.get(lang) || 0) + bytes);
      totalBytes += bytes;
    }
  }
  const languages = [...totals.entries()]
    .map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes);
  const repos = data.repos
    .map((r) => {
      const entries = Object.entries(r.langs).sort((a, b) => b[1] - a[1]);
      return {
        name: r.name,
        url: "https://github.com/" + user + "/" + encodeURIComponent(r.name),
        bytes: entries.reduce((s, [, b]) => s + b, 0),
        entries,
      };
    })
    .sort((a, b) => b.bytes - a.bytes);
  return { languages, repos, totalBytes, repoCount: data.repos.length };
}

export type Summary = ReturnType<typeof aggregate>;
