function hashName(str: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x21f0aaad);
  h ^= h >>> 15;
  h = Math.imul(h, 0x735a2d97);
  h ^= h >>> 15;
  return h >>> 0;
}

const palette = new Map(
  Object.entries({
    TypeScript: "#3178c6",
    JavaScript: "#eab929",
    Python: "#47ac9e",
    Rust: "#e77552",
    Go: "#00add8",
    Shell: "#8e76d6",
    HTML: "#e34c26",
    CSS: "#a855f7",
    Java: "#b66424",
    Vue: "#42b883",
    Swift: "#f05138",
  }),
);
export function langColor(name: string) {
  return palette.get(name) ?? "oklch(68% 0.145 " + (hashName(name) % 360) + ")";
}
export function fmtBytes(n: number) {
  if (n < 1024) return n + " B";
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let u = -1;
  do {
    n /= 1024;
    u++;
  } while (n >= 1024 && u < units.length - 1);
  return n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) + " " + units[u];
}

export function pct(n: number, total: number) {
  return total > 0 ? ((100 * n) / total).toFixed(1) + "%" : "0%";
}
