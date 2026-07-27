import express, { type NextFunction, type Request, type Response } from "express";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import { TradingEngine, type Timeframe } from "./market.js";

const PORT = readPort(process.env.PORT, 3001);
const TICK_INTERVAL_MS = 2_000;
const MINUTES_PER_TICK = 5;
const WEB_DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const TIMEFRAMES: Timeframe[] = ["1D", "1W", "1M", "YTD", "1Y", "3Y", "5Y"];
const engine = new TradingEngine();
const app = express();

let autoRun = true;

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use((_request, response, next) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  next();
});
app.options("*splat", (_request, response) => response.sendStatus(204));

app.get("/api/bootstrap", (_request, response) => response.json(engine.bootstrap()));
app.get("/api/market", (_request, response) => response.json(engine.marketSnapshot()));
app.get("/api/candles/:symbol", (request, response) => {
  const rawTimeframe = String(request.query.timeframe ?? "1D").toUpperCase();
  const timeframe = (TIMEFRAMES.includes(rawTimeframe as Timeframe) ? rawTimeframe : "1D") as Timeframe;
  const symbol = request.params.symbol.toUpperCase();
  const candles = symbol === "IHSG" ? engine.indexCandles(timeframe) : engine.candles(symbol, timeframe);
  response.json({ symbol, timeframe, candles });
});
app.post("/api/orders", (request, response) => {
  const result = engine.submit(request.body as Record<string, unknown> | null);
  broadcast({ type: "ACCOUNT", data: result.account });
  response.status(result.accepted ? 201 : 200).json(result.account);
});
app.delete("/api/orders/:id", (request, response) => {
  const result = engine.cancel(request.params.id);
  if (result.status === 200) broadcast({ type: "ACCOUNT", data: result.body });
  response.status(result.status).json(result.body);
});
app.post("/api/reset", (_request, response) => {
  engine.reset();
  broadcastAll();
  response.json(engine.bootstrap());
});
app.get("/api/management/:symbol", (request, response) => {
  const view = engine.managementView(request.params.symbol);
  if (!view) return void response.status(404).json({ error: "Unknown symbol" });
  response.json(view);
});
app.post("/api/management/:symbol/action", (request, response) => {
  const actionId = String((request.body as { actionId?: unknown } | null)?.actionId ?? "");
  const result = engine.applyManagementAction(request.params.symbol, actionId);
  if (!result.ok) return void response.status(400).json({ error: result.error });
  broadcastAll();
  response.json({ ok: true, management: engine.managementView(request.params.symbol), account: engine.accountSnapshot() });
});
app.get("/api/negotiate/:symbol", (request, response) => {
  const view = engine.negotiationView(request.params.symbol);
  if (!view) return void response.status(404).json({ error: "Unknown symbol" });
  response.json(view);
});
app.post("/api/negotiate/:symbol", (request, response) => {
  const body = request.body as { topic?: unknown; offerPremiumPct?: unknown } | null;
  const topic = String(body?.topic ?? "GREET");
  const offer = body?.offerPremiumPct === undefined ? undefined : Number(body.offerPremiumPct);
  const result = engine.negotiate(request.params.symbol, topic, offer);
  if (!result.ok) return void response.status(400).json({ error: result.error });
  if (result.account) broadcastAll();
  response.json({ ok: true, view: result.view, account: result.account ?? engine.accountSnapshot() });
});
app.get("/api/career", (_request, response) => response.json(engine.careerView()));
app.post("/api/career/mode", (request, response) => {
  const mode = String((request.body as { mode?: unknown } | null)?.mode ?? "");
  const result = engine.setCareerMode(mode);
  if (!result.ok) return void response.status(400).json({ error: result.error });
  broadcastAll();
  response.json({ ok: true, career: engine.careerView(), account: engine.accountSnapshot() });
});
app.post("/api/career/cert", (request, response) => {
  const certId = String((request.body as { certId?: unknown } | null)?.certId ?? "");
  const result = engine.takeCertification(certId);
  if (!result.ok) return void response.status(400).json({ error: result.error });
  broadcastAll();
  response.json({ ok: true, career: engine.careerView(), account: engine.accountSnapshot() });
});
app.post("/api/career/mandate", (request, response) => {
  const body = request.body as { symbol?: unknown; distributeDay?: unknown; pumpFirst?: unknown } | null;
  const result = engine.mandateIpo(String(body?.symbol ?? ""), Number(body?.distributeDay ?? 0), Boolean(body?.pumpFirst));
  if (!result.ok) return void response.status(400).json({ error: result.error });
  broadcastAll();
  response.json({ ok: true, career: engine.careerView(), ipos: engine.ipoSnapshot() });
});
app.get("/api/ipos", (_request, response) => response.json(engine.ipoSnapshot()));
app.post("/api/ipos/subscribe", (request, response) => {
  const body = request.body as { symbol?: unknown; lots?: unknown } | null;
  const symbol = String(body?.symbol ?? "");
  const lots = Number(body?.lots);
  const result = engine.subscribeIpo(symbol, lots);
  if (!result.ok) return void response.status(400).json({ error: result.error });
  broadcastAll();
  response.json({ ok: true, account: result.account, ipos: engine.ipoSnapshot() });
});
app.post("/api/config/cash", (request, response) => {
  const value = Number((request.body as { initialCash?: unknown } | null)?.initialCash);
  if (!Number.isFinite(value) || value <= 0) return void response.status(400).json({ error: "initialCash must be a positive number" });
  engine.setInitialCash(value);
  broadcastAll();
  response.json(engine.bootstrap());
});

// Simulation clock controls.
app.post("/api/sim/skip", (request, response) => {
  const body = request.body as { minutes?: unknown; days?: unknown } | null;
  const minutes = Number(body?.minutes);
  const days = Number(body?.days);
  if (Number.isFinite(days) && days > 0) engine.skipDays(days);
  else if (Number.isFinite(minutes) && minutes > 0) engine.advance(Math.min(minutes, 24 * 60));
  else engine.skipToNextOpen();
  broadcastAll();
  response.json({ session: engine.sessionSnapshot(), account: engine.accountSnapshot() });
});

app.post("/api/sim/auto", (request, response) => {
  autoRun = Boolean((request.body as { running?: unknown } | null)?.running);
  response.json({ autoRun, session: engine.sessionSnapshot() });
});

if (existsSync(WEB_DIST)) {
  // Never cache index.html so a rebuilt bundle hash is always picked up.
  app.use(express.static(WEB_DIST, {
    setHeaders: (response, filePath) => {
      if (filePath.endsWith("index.html")) response.setHeader("Cache-Control", "no-store");
    },
  }));
  app.get("*splat", (request, response, next) => {
    if (request.path.startsWith("/api/")) return next();
    // Missing static assets must 404 — never fall back to HTML, or the browser
    // would try to execute HTML as JS/CSS and silently blank the page.
    if (request.path.startsWith("/assets/") || /\.[a-zA-Z0-9]+$/.test(request.path)) {
      return void response.status(404).json({ error: "Not found" });
    }
    response.setHeader("Cache-Control", "no-store");
    response.sendFile(join(WEB_DIST, "index.html"));
  });
}

app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
  void next;
  if (error instanceof SyntaxError) return void response.status(400).json({ error: "Invalid JSON body" });
  console.error(error);
  response.status(500).json({ error: "Internal server error" });
});

const server = createServer(app);
const websocketServer = new WebSocketServer({ noServer: true });
server.on("upgrade", (request, socket, head) => {
  const pathname = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`).pathname;
  if (pathname !== "/ws") { socket.write("HTTP/1.1 404 Not Found\r\n\r\n"); socket.destroy(); return; }
  websocketServer.handleUpgrade(request, socket, head, (websocket) => websocketServer.emit("connection", websocket, request));
});
websocketServer.on("connection", (socket) => {
  socket.send(JSON.stringify({ type: "TICK", data: engine.marketSnapshot(), index: engine.indexSnapshot() }));
  socket.send(JSON.stringify({ type: "ACCOUNT", data: engine.accountSnapshot() }));
  socket.send(JSON.stringify({ type: "SESSION", data: engine.sessionSnapshot() }));
  socket.send(JSON.stringify({ type: "NEWS", data: engine.newsSnapshot() }));
  socket.send(JSON.stringify({ type: "IPOS", data: engine.ipoSnapshot() }));
});

function broadcast(message: object): void {
  const payload = JSON.stringify(message);
  for (const client of websocketServer.clients) if (client.readyState === WebSocket.OPEN) client.send(payload);
}

function broadcastAll(): void {
  broadcast({ type: "TICK", data: engine.marketSnapshot(), index: engine.indexSnapshot() });
  broadcast({ type: "ACCOUNT", data: engine.accountSnapshot() });
  broadcast({ type: "SESSION", data: engine.sessionSnapshot() });
  broadcast({ type: "NEWS", data: engine.newsSnapshot() });
  broadcast({ type: "IPOS", data: engine.ipoSnapshot() });
}

const timer = setInterval(() => {
  if (!autoRun) return;
  engine.advance(MINUTES_PER_TICK);
  broadcastAll();
}, TICK_INTERVAL_MS);
timer.unref();
server.listen(PORT, () => console.log(`Bursara Sandbox API listening on http://localhost:${PORT}`));

function readPort(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 65_535 ? parsed : fallback;
}
