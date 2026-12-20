// Serve the static client demo on loopback. No API, telemetry or directory listings.
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readFile } from "node:fs";
const root = fileURLToPath(new URL(".", import.meta.url));
const packaged = existsSync(join(root, "index.html"));
const types = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".html": "text/html; charset=utf-8",
};
const port = 3840;
createServer((req, res) => {
  if (
    !["GET", "HEAD"].includes(req.method) ||
    req.headers.host !== "127.0.0.1:" + port
  ) {
    res.writeHead(403).end();
    return;
  }
  const path = req.url.split("?")[0];
  if (path === "/favicon.ico") {
    res.writeHead(204).end();
    return;
  }
  let file = packaged ? "index.html" : ".next/server/app/index.html";
  if (path.startsWith("/_next/static/") || path.startsWith("/kdl/")) {
    if (path.includes("..") || !/^[a-zA-Z0-9_.\/-]+$/.test(path)) {
      res.writeHead(404).end();
      return;
    }
    file = packaged
      ? path
      : path.startsWith("/kdl/")
        ? "public" + path
        : path.replace("/_next/", ".next/");
  } else if (path.includes(".") && !req.headers.accept?.includes("text/html")) {
    res.writeHead(404).end();
    return;
  }
  readFile(join(root, file), (err, data) => {
    if (err) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
    });
    res.end(data);
  });
}).listen(port, "127.0.0.1", () =>
  console.log("Galeeuz · http://127.0.0.1:3840 · Ctrl+C para salir"),
);
