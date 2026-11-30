import { once } from "node:events";
import { createServer } from "node:http";
import next from "next";

if (!process.connected) throw new Error("Run scripts/dev-isolated.mjs instead");

let app;
let handle;
const hostname = "127.0.0.1";
const server = createServer(async (req, res) => {
  try {
    if (handle) await handle(req, res);
    else res.writeHead(503).end();
  } catch (error) {
    console.error(error);
    if (res.headersSent) res.destroy();
    else res.writeHead(500).end();
  }
});

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  server.closeAllConnections();
  await app?.close();
  process.exit(0);
}

process.once("disconnect", stop);
// Ctrl+C can reach both processes; let the supervisor coordinate shutdown.
process.on("SIGINT", () => {});

server.listen(0, hostname);
await once(server, "listening");
const { port } = server.address();
app = next({ dev: true, webpack: true, hostname, port, httpServer: server });
await app.prepare();
if (!stopping) {
  handle = app.getRequestHandler();
  process.send(port);
}
