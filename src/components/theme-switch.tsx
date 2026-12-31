import { useLayoutEffect, useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const modes = [
  ["light", "Light", Sun],
  ["system", "System", Monitor],
  ["dark", "Dark", Moon],
] as const;
const key = "language-stats-theme";
function readMode() {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "system";
}
export function ThemeSwitch() {
  const [mode, setMode] = useState<string>(readMode);
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      document.documentElement.dataset.theme =
        mode === "system" ? (media.matches ? "dark" : "light") : mode;
    }
    function storage(e: StorageEvent) {
      if (e.key === key || !e.key) setMode(readMode());
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
    };
  }, [mode]);
  return (
    <ToggleGroup
      aria-label="Color theme"
      value={[mode]}
      spacing={0}
      onValueChange={([next]) => {
        if (!next) return;
        setMode(next);
        try {
          localStorage.setItem(key, next);
        } catch {}
      }}
      className="rounded-xl bg-muted p-1"
    >
      {modes.map(([id, label, Icon]) => (
        <ToggleGroupItem
          key={id}
          value={id}
          title={label + " theme"}
          aria-label={label + " theme"}
          className="size-9 cursor-pointer rounded-lg! text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-primary aria-pressed:shadow-xs sm:size-8"
        >
          <Icon />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
