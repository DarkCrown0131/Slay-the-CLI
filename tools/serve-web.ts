// Serve dist-web/ on http://127.0.0.1:3030. Run with bun:
//   bun tools/serve-web.ts
// PORT overrides the port. Only the built assets are served; the game itself
// runs in the browser and keeps its save in localStorage.

import { extname, join, normalize, sep } from "node:path";

const root = join(import.meta.dir, "..", "dist-web");
const port = Number(process.env.PORT ?? 3030);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = normalize(join(root, rel));
    if (!file.startsWith(root + sep)) return new Response("forbidden", { status: 403 });
    const handle = Bun.file(file);
    if (!(await handle.exists())) return new Response("not found", { status: 404 });
    return new Response(handle, {
      headers: { "content-type": TYPES[extname(file)] ?? "application/octet-stream" },
    });
  },
});

console.log(`serving dist-web/ at http://127.0.0.1:${port}/`);
