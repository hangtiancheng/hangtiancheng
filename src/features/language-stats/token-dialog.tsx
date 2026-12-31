import type { RefObject } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useReveal } from "@/hooks/use-reveal";
import type { useStats } from "./use-stats";

type Credentials = Pick<
  ReturnType<typeof useStats>,
  "busy" | "setCredential"
> & { close: () => void; trigger: RefObject<HTMLButtonElement | null> };
export default function TokenDialog({
  close,
  trigger,
  busy,
  setCredential,
}: Credentials) {
  function apply(value: string) {
    if (!busy) {
      close();
      setCredential(value.trim());
    }
  }
  return (
    <Dialog
      defaultOpen
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        finalFocus={trigger}
        className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <KeyRound className="size-5 text-primary" />
            GitHub API token
          </DialogTitle>
          <DialogDescription>
            Use a public read-only token for a higher request limit. It stays in
            memory until you clear it or reload this page.
          </DialogDescription>
        </DialogHeader>
        <TokenForm busy={busy} apply={apply} />
      </DialogContent>
    </Dialog>
  );
}

function TokenForm({
  busy,
  apply,
}: {
  busy: boolean;
  apply: (value: string) => void;
}) {
  const ref = useReveal<HTMLFormElement>("panel");
  return (
    <form
      id="token-panel"
      ref={ref}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        apply(String(new FormData(e.currentTarget).get("token") ?? ""));
      }}
    >
      <Label htmlFor="token-input">Personal access token</Label>
      <Input
        name="token"
        id="token-input"
        type="password"
        autoFocus
        autoComplete="off"
        required
        placeholder="github_pat_…"
        className="md:text-base"
      />
      <DialogFooter>
        <Button
          type="button"
          id="token-clear"
          variant="outline"
          disabled={busy}
          onClick={() => apply("")}
        >
          Clear
        </Button>
        <Button type="submit" id="token-save" disabled={busy}>
          Use &amp; refresh
        </Button>
      </DialogFooter>
    </form>
  );
}
