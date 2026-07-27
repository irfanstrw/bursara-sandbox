---
inclusion: always
---

# Technical conventions

- React 19 + TypeScript + Vite frontend in `src/`.
- Express 5 + WebSocket simulation server in `server/`.
- `TradingEngine` is the single source of truth for cash, positions,
  orders, trades, and generated prices.
- Frontend components never calculate fills or mutate balances.
- REST handles bootstrap, order submission, cancellation, and reset.
- WebSocket broadcasts simulated market ticks and account snapshots.
- Use a seeded linear-congruential generator so reset produces a
  reproducible price path.
- Keep dependencies pinned to exact versions.
- Charts use `lightweight-charts` (candlestick + line). All fonts and assets
  bundle locally; nothing is fetched from a network at runtime.
- The engine owns a simulated WIB clock. Daily OHLC history is generated
  deterministically per symbol; the last historical close anchors the live
  intraday path, which is revealed as the clock advances.
- Candle timeframes (1D/1W/1M/YTD/1Y/3Y/5Y) are derived server-side and
  served via `GET /api/candles/:symbol?timeframe=`.
- Simulation clock is driven by `POST /api/sim/skip` and `POST /api/sim/auto`.

## Validation

- `npm run build` compiles frontend and server.
- `npm run lint` must pass with zero errors.
- `npm run lint` checks TypeScript and React source.
- No production claim may be inferred from a successful demo build.
