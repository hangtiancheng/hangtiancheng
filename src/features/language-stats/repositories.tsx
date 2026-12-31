import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { fmtBytes, langColor, pct } from "./format";
import type { Summary } from "./model";

export function Repositories({ repos }: Pick<Summary, "repos">) {
  const largest = repos.filter((r) => r.bytes > 0).slice(0, 12);
  return (
    <Card className="gap-1">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          Largest repositories
          <Badge variant="secondary">{largest.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent id="repos" className="divide-y divide-border">
        {largest.map((repo) => {
          const entries = repo.entries.slice(0, 5);
          const other =
            repo.bytes - entries.reduce((sum, [, bytes]) => sum + bytes, 0);
          if (other) entries.push(["Other", other]);
          return (
            <Collapsible key={repo.name}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1 sm:grid-cols-[minmax(0,1fr)_1.4fr_8rem] sm:py-0">
                <Button
                  variant="link"
                  nativeButton={false}
                  render={
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="h-auto min-h-11 justify-start px-0 text-left whitespace-normal"
                >
                  {repo.name}
                  <ArrowUpRight className="size-3.5" />
                </Button>
                <div
                  className="col-span-2 row-start-2 flex h-2 overflow-hidden rounded-full sm:col-span-1 sm:row-auto"
                  role="img"
                  aria-label={entries
                    .map(([lang, b]) => lang + " " + pct(b, repo.bytes))
                    .join(", ")}
                >
                  {entries.map(([lang, bytes], i) => (
                    <span
                      key={i}
                      title={lang + " " + pct(bytes, repo.bytes)}
                      style={{
                        width: (100 * bytes) / repo.bytes + "%",
                        backgroundColor: i === 5 ? "#8996a8" : langColor(lang),
                      }}
                    />
                  ))}
                </div>
                <CollapsibleTrigger
                  aria-label={"Language breakdown for " + repo.name}
                  render={
                    <Button
                      variant="ghost"
                      className="group justify-self-end px-2 text-muted-foreground tabular-nums"
                    />
                  }
                >
                  {fmtBytes(repo.bytes)}
                  <ChevronDown className="group-aria-expanded:rotate-180 motion-safe:transition-transform" />
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="mb-3 grid gap-2 rounded-xl bg-muted/60 p-3 sm:grid-cols-2 sm:gap-x-8">
                {repo.entries.map(([name, bytes]) => (
                  <div
                    key={name}
                    className="flex items-center gap-2 text-xs tabular-nums"
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: langColor(name) }}
                    />
                    {name}
                    <span className="ml-auto whitespace-nowrap text-muted-foreground">
                      {fmtBytes(bytes)}
                    </span>
                    <span className="w-12 shrink-0 text-right">
                      {pct(bytes, repo.bytes)}
                    </span>
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </CardContent>
    </Card>
  );
}
