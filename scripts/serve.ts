import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const types = new Map([
  [".html", "text/html"],
  [".css", "text/css"],
  [".woff2", "font/woff2"],
  [".js", "text/javascript"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
  [".svg", "image/svg+xml"],
]);
export function createPreviewServer() {
  return createServer(async (req, res) => {
    const name = req.url?.split("?")[0].slice(1) || "index.html";
    const type =
      /^(?:assets\/)?[\w.-]+$/.test(name) && types.get(extname(name));
    if (!type) return res.writeHead(404).end();
    try {
      const data = await readFile("dist/" + name);
      res
        .writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" })
        .end(data);
    } catch {
      res.writeHead(404).end("Run pnpm build first.");
    }
  });
}

if (import.meta.main) {
  const server = createPreviewServer();
  server.listen(Number(process.env.PORT ?? 4173), "127.0.0.1", () => {
    const address = server.address();
    if (address && typeof address !== "string")
      console.log("http://127.0.0.1:" + address.port);
  });
}
