# Bursara Sandbox

An independent virtual-trading and investor-onboarding concept inspired by
an Indonesian securities internship use case. It is a **fictional, unofficial
educational project** — not affiliated with any real brokerage — uses no
confidential systems, and provides no investment advice.

## Why this project exists

A first-time investor often sees a trading screen before understanding lots,
bid/offer, limit prices, buying power, fees, order rejection, or portfolio
P&L. Bursara Sandbox lets a learner practice those mechanics with virtual
cash before risking real funds.

## Features

- Six illustrative Indonesian equities with static starting-price snapshots
- Fully offline-at-runtime, deterministic market simulation every 2 seconds
- WebSocket watchlist and rolling charts
- Market and limit BUY/SELL orders
- Open orders, cancellation, fills, and clear rejection reasons
- Simulated buy/sell fees and portfolio accounting
- Holdings, trade history, realized/unrealized P&L, and buying power
- Academy missions for order basics, price control, diversification, and
  learning from rejected orders
- One-click deterministic sandbox reset

## Price-data policy

The application never calls IDX or another market-data provider at runtime.
Initial values are manually stored reference snapshots captured during
project development and may become stale. Every movement, quote, volume,
order execution, account, and P&L figure shown after startup is simulated.
The price path uses a seeded pseudo-random generator, making reset behavior
repeatable for demos.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The Express/WebSocket server runs on port 3001
and Vite proxies `/api` and `/ws` to it.

```bash
npm run build
npm run lint
```

## Architecture

```text
React UI ── REST ───────┐
React UI ── WebSocket ──┤ TradingEngine (in-memory authority)
                        ├─ deterministic market ticks
                        ├─ order validation and fills
                        └─ cash, positions, orders, and trades
```

## Built with Kiro

The `.kiro/` directory preserves the engineering workflow:

- `specs/simulated-market` — deterministic offline pricing and WebSocket feed
- `specs/virtual-brokerage` — order lifecycle and portfolio accounting
- `specs/learning-experience` — educational missions and product UX
- `steering/product.md` — product safety and positioning guardrails
- `steering/tech.md` — architecture and validation conventions
- `hooks/validate-after-task.json` — production build after completed tasks

This makes the repository useful as both a working demo and a transparent
case study of requirements-to-implementation development.

## Prototype limitations

This is a single-user, in-memory educational prototype. It does not model
real exchange liquidity, auctions, halts, partial fills, settlement,
corporate actions, authentication, persistence, official tick rules, or
production security controls.
