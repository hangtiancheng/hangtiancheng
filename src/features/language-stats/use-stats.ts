import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collect } from "./github";
import { aggregate, validData, type Data } from "./model";
import type { StatsState } from "./stats-store";

const ttl = 86400000;

function cached(key: string): { ts: number; data: Data } | undefined {
  try {
    const entry = JSON.parse(localStorage.getItem(key) ?? "null");
    const age = Date.now() - entry?.ts;
    if (
      Number.isFinite(entry?.ts) &&
      age >= 0 &&
      age < ttl &&
      validData(entry.data)
    )
      return entry;
  } catch {
    /* Storage may be unavailable. */
  }
}

export function useStats(user: string, state: StatsState) {
  const {
    filters,
    session: { token, revision },
    setFilter,
    setCredential,
  } = state;
  const [progress, setProgress] = useState("");
  const { forks, archived } = filters;
  const key = ["stats-v2", user, forks, archived].join(":");
  const initial = useMemo(
    () => (revision === 0 ? cached(key) : undefined),
    [key, revision],
  );
  const query = useQuery({
    queryKey: ["languages", user, forks, archived, revision],
    initialData: initial?.data,
    initialDataUpdatedAt: initial?.ts,
    staleTime: ttl,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    networkMode: "always",
    queryFn: async ({ signal }) => {
      setProgress("Fetching profile…");
      const data = await collect(
        user,
        token,
        signal,
        setProgress,
        forks,
        archived,
      );
      signal.throwIfAborted();
      if (!token)
        try {
          localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          /* Only in-memory caching is available. */
        }
      return data;
    },
  });
  const data = query.isError ? undefined : query.data;
  const summary = useMemo(
    () => (data ? aggregate(data, user) : undefined),
    [data, user],
  );
  return {
    filters,
    setFilter,
    hasToken: Boolean(token),
    setCredential,
    profile: data?.profile,
    summary,
    progress,
    busy: query.isFetching,
    error: query.error?.message,
    refresh: () => query.refetch(),
    updatedAt: query.dataUpdatedAt,
  };
}
