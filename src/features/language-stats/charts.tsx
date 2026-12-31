import { lazy, Suspense, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { useReveal } from "@/hooks/use-reveal";
import { langColor, fmtBytes, pct } from "./format";
import type { Summary } from "./model";

const LanguagePie = lazy(() =>
  import("./language-pie").catch(() => ({
    default: () => (
      <p className="text-sm text-muted-foreground">
        Chart unavailable. Reload to retry.
      </p>
    ),
  })),
);
export function Charts({ languages, totalBytes }: Summary) {
  const bars = useReveal<HTMLDivElement>("bars");
  const [hidden, setHidden] = useState(new Set<number>());
  const top = languages
    .slice(0, 10)
    .map((item) => ({ ...item, fill: langColor(item.name) }));
  const slices = top.slice(0, 9);
  const other = languages.slice(9).reduce((sum, item) => sum + item.bytes, 0);
  if (other) slices.push({ name: "Other", fill: "#8996a8", bytes: other });
  const visible = slices.filter((_, i) => !hidden.has(i));
  return (
    <section className="grid min-w-0 gap-3 sm:gap-4 md:grid-cols-2">
      <Card className="gap-2">
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Language share
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-center gap-1">
          <div className="relative h-44 sm:h-48">
            <Suspense
              fallback={
                <Skeleton className="mx-auto aspect-square h-full rounded-full" />
              }
            >
              <LanguagePie visible={visible} />
            </Suspense>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <strong
                id="donut"
                className="text-base font-semibold tracking-tight tabular-nums sm:text-lg"
              >
                {fmtBytes(visible.reduce((sum, l) => sum + l.bytes, 0))}
              </strong>
              <span className="text-xs text-muted-foreground">
                {hidden.size ? "Visible code" : "Total code"}
              </span>
            </div>
          </div>
          <div id="legend" className="grid grid-cols-2 gap-x-2 sm:gap-x-4">
            {slices.map(({ name, bytes, fill }, i) => (
              <Toggle
                key={i}
                title={fmtBytes(bytes)}
                pressed={!hidden.has(i)}
                className="h-auto min-h-10 w-full cursor-pointer justify-start gap-1.5 px-0.5 text-xs whitespace-normal aria-pressed:bg-transparent aria-pressed:hover:bg-muted aria-[pressed=false]:line-through aria-[pressed=false]:opacity-60 sm:min-h-8 sm:text-[13px]"
                onPressedChange={(pressed) => {
                  const next = new Set(hidden);
                  if (pressed) next.delete(i);
                  else next.add(i);
                  setHidden(next);
                }}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: fill }}
                />
                <span className="text-left">{name}</span>
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {pct(bytes, totalBytes)}
                </span>
              </Toggle>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card className="gap-2">
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Top languages by size
          </CardTitle>
        </CardHeader>
        <CardContent ref={bars} className="grid gap-2.5 py-1">
          {top.map(({ name, bytes, fill }) => (
            <Progress
              key={name}
              value={(100 * bytes) / top[0].bytes}
              aria-valuetext={fmtBytes(bytes)}
              className="items-center gap-1"
              indicatorColor={fill}
            >
              <ProgressLabel className="text-[13px]">{name}</ProgressLabel>
              <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                {fmtBytes(bytes)}
              </span>
            </Progress>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}
