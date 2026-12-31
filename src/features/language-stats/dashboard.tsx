import { lazy, Suspense, useState, useRef } from "react";
import {
  ArrowUpRight,
  KeyRound,
  CircleAlert,
  Clock3,
  FileQuestion,
  RefreshCw,
} from "lucide-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { StatsState } from "./stats-store";
import { useStats } from "./use-stats";

import { fmtBytes } from "./format";
import type { Summary } from "./model";

const Details = lazy(() =>
  import("./details").catch(() => ({
    default: () => (
      <Alert variant="destructive">
        Couldn’t load the charts. Reload the page to retry.
      </Alert>
    ),
  })),
);
const TokenDialog = lazy(() =>
  import("./token-dialog").catch(() => ({
    default: () => (
      <Alert variant="destructive">
        Couldn’t load the token form. Reload the page to retry.
      </Alert>
    ),
  })),
);
const client = new QueryClient();
type StatsProps = { user: string; state: StatsState };

export default function StatsPage(props: StatsProps) {
  return (
    <QueryClientProvider client={client}>
      <Dashboard {...props} />
    </QueryClientProvider>
  );
}

function Overview({ summary, busy }: { summary?: Summary; busy: boolean }) {
  const stats = [
    ["repos", "Repositories", summary?.repoCount],
    ["langs", "Languages", summary?.languages.length],
    ["size", "Code size", summary && fmtBytes(summary.totalBytes)],
    ["top", "Top language", summary?.languages[0]?.name],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-0">
      {stats.map(([id, label, value]) => (
        <div
          key={id}
          className="min-w-0 sm:border-l sm:border-border sm:pl-5 sm:first:border-0 sm:first:pl-0"
        >
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd
            id={"stat-" + id}
            className="mt-0.5 text-lg leading-tight font-semibold tracking-tight tabular-nums lg:text-xl"
          >
            {value ??
              (busy ? <Skeleton className="h-7 w-20 bg-accent-strong" /> : "–")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Dashboard({ user, state }: StatsProps) {
  const {
    profile,
    summary,
    busy,
    error,
    progress,
    filters,
    setFilter,
    refresh,
    setCredential,
    hasToken,
    updatedAt,
  } = useStats(user, state);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Card className="gap-3">
        <CardHeader className="flex flex-wrap items-center gap-2.5">
          <Avatar className="size-10">
            <AvatarImage
              src={
                profile?.avatar_url.startsWith(
                  "https://avatars.githubusercontent.com/",
                )
                  ? profile.avatar_url
                  : undefined
              }
              alt=""
            />
            <AvatarFallback className="bg-accent text-xl font-semibold text-primary">
              {user[0].toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              {profile?.name || user}
            </h2>
            <Button
              nativeButton={false}
              render={<a href={"https://github.com/" + user} />}
              variant="link"
              className="h-auto max-w-full justify-start p-0 whitespace-normal"
            >
              @{user}
              <ArrowUpRight className="size-3.5" />
            </Button>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:*:h-9">
            <Button
              variant="outline"
              id="token-toggle"
              aria-haspopup="dialog"
              aria-expanded={open}
              ref={trigger}
              onClick={() => setOpen(true)}
            >
              <KeyRound />
              {hasToken ? "Token active" : "API token"}
            </Button>
            {open && (
              <Suspense fallback={null}>
                <TokenDialog
                  busy={busy}
                  setCredential={setCredential}
                  close={() => setOpen(false)}
                  trigger={trigger}
                />
              </Suspense>
            )}
            <Button id="refresh" disabled={busy} onClick={() => refresh()}>
              {busy ? <Spinner /> : <RefreshCw />}Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Separator />
          <Overview summary={summary} busy={busy} />
        </CardContent>
      </Card>
      <div className="-my-2 flex flex-wrap items-center gap-x-4 px-1 text-sm">
        {(["forks", "archived"] as const).map((key) => (
          <Label key={key} className="min-h-11 cursor-pointer sm:min-h-10">
            <Checkbox
              id={"skip-" + key}
              checked={filters[key]}
              disabled={busy}
              onCheckedChange={(checked) => setFilter(key, checked)}
            />
            Skip {key}
          </Label>
        ))}
        <span
          role="status"
          className="flex items-center gap-1.5 text-xs text-muted-foreground sm:ml-auto"
        >
          {busy ? (
            progress
          ) : summary ? (
            <>
              <Clock3 className="size-3.5" />
              Updated{" "}
              {new Date(updatedAt).toLocaleString("en", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </>
          ) : null}
        </span>
      </div>
      {error && (
        <Alert
          variant="destructive"
          id="banner"
          className="border-destructive/30 p-4"
        >
          <CircleAlert />
          <AlertTitle>Couldn’t load language stats</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {busy && !summary && <Skeleton className="h-96 rounded-xl" />}
      {summary &&
        (summary.totalBytes ? (
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
            <Details key={updatedAt} summary={summary} />
          </Suspense>
        ) : (
          <Empty id="banner" className="border border-border bg-card py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileQuestion />
              </EmptyMedia>
              <EmptyTitle>No language data</EmptyTitle>
              <EmptyDescription>
                Try including forks or archived repositories.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ))}
    </>
  );
}
