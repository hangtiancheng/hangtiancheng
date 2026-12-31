import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { ThemeSwitch } from "@/components/theme-switch";
import "./styles/globals.css";

const params = new URLSearchParams(location.search);
const requested = params.get("store");
const loadMobx =
  requested === "mobx" || (requested !== "jotai" && Math.random() < 0.5);
const Dashboard = lazy(() =>
  (loadMobx
    ? import(
        /* webpackChunkName: "mobx-page" */ "./features/language-stats/mobx-page"
      )
    : import(
        /* webpackChunkName: "jotai-page" */ "./features/language-stats/jotai-page"
      )
  ).catch(() => ({
    default: () => (
      <Alert variant="destructive">
        Couldn’t load language stats. Reload the page to retry.
      </Alert>
    ),
  })),
);
try {
  localStorage.removeItem("gh-lang-stats-token");
} catch {}
const user = params.get("user") ?? "hangtiancheng";
const valid = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(user);
if (valid) document.title = "Language stats · " + user;
createRoot(document.getElementById("root")!).render(
  <main className="mx-auto grid max-w-5xl grid-cols-1 gap-3 px-3 pt-3 pb-6 wrap-anywhere sm:gap-4 sm:px-5 sm:pt-5">
    <header className="flex items-center justify-between gap-1">
      <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
        Language stats
      </h1>
      <ThemeSwitch />
    </header>
    {valid ? (
      <Suspense fallback={<Skeleton className="h-36 rounded-xl" />}>
        <Dashboard user={user} />
      </Suspense>
    ) : (
      <Alert id="banner" variant="destructive">
        <AlertTitle>Invalid GitHub username</AlertTitle>
        <AlertDescription>Check the user query parameter.</AlertDescription>
      </Alert>
    )}
  </main>,
);
