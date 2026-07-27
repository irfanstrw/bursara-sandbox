# Bursara Sandbox

An independent virtual-trading simulator inspired by the Indonesian stock
exchange (IDX). **Fictional and unofficial** — not affiliated with any real
brokerage — uses no confidential systems, and provides no investment advice.

Built with Kiro, demonstrating spec-driven development from requirements
through design to implementation.

## Why this project exists

A first-time investor often sees a trading screen before understanding lots,
bid/offer, limit prices, ARA/ARB, buying power, fees, or portfolio P&L.
Bursara Sandbox lets a learner practice those mechanics with Rp 1 T of
virtual cash — and go deeper by managing companies, negotiating with
controllers, running an underwriter desk, or climbing a career ladder.

## Core Features

- **170+ simulated IDX-style equities** across boards (UTAMA, PENGEMBANGAN,
  AKSELERASI, EKONOMI BARU) with realistic market caps, fundamentals
  (PER/PBV/dividend), and free-float models
- **IHSG index** with its own chart and a Trending panel (top gainers/losers)
- **ARA/ARB bands** (≤200: 35%, 200–5000: 25%, >5000: 20%) with multi-day
  locks (ARA/ARB berjilid) when you corner the float
- **Order types**: market, limit, take profit, stop loss, trailing stop
- **Candlestick & line charts** across 1D / 1W / 1M / YTD / 1Y / 3Y / 5Y
- **Two-sided orderbook** that scales by market cap & liquidity
- **Free-float price model**: buying absorbs float → drier = easier to move →
  full corner pins price; selling releases it back
- **BEI surveillance**: UMA flag at 3-day streak, suspend at 5-day streak,
  automatic unsuspension after cooling-down
- **Conglomerate groups** (10 fictional camps) with intra-group news sympathy
- **NPC "smart money"**: institutional flow makes blue chips stable/active and
  gorengan erratic/thin — volume & price behaviour scale with liquidity
- **Insider reports**: filed when major holders accumulate/distribute
- **IPO Center**: book-building, allotment, underwriter grades (TOP/MID/WEAK),
  prospectus scores; strong IPOs chain ARA for weeks, weak ones bleed ARB
- **Owner negotiation** (algorithmic haggling): offer a premium %, counter-bid,
  build rapport, buy the controller's block outright, propose a backdoor
  listing, or take a board seat
- **Controller management** (manager game): once you control a company, run
  operations — add machines, hire, marketing, R&D, buyback, dividends, ESG —
  and watch improved fundamentals revalue the stock
- **Career mode** with two switchable paths:
  - 📈 **Trader** (buy-side ladder): missions auto-verified from real trading
    performance (profit, multi-sector gains, IPO allotments, becoming a
    controller) gate progression through ranks + certifications
  - 🏦 **Underwriter** (IB toggle): immediately choose IPOs to mandate, receive
    locked underwriter shares, set distribution strategy (goreng first vs direct),
    lock-up releases after ~1 month
- **Configurable balance** (Rp 1 jt – Rp 1 T), daily salary from career, dividends
- **Market clock** (WIB 09:00–15:00), time-skip (+30m / +1d / +1w)
- **Shareholder cap table** always totals exactly 100%

## Price-data policy

The application **never** calls IDX or another market-data provider at
runtime. Initial values are manually stored reference snapshots. Every
movement, quote, volume, order execution, account, and P&L figure shown
after startup is simulated with a seeded pseudo-random generator.

## Run locally

```bash
npm install
npm run build          # compiles frontend (dist/) + server (dist-server/)
node dist-server/index.js   # starts API + serves UI on http://localhost:3001
```

Development (hot-reload):

```bash
npm run dev            # Vite dev server on :5173, proxies /api & /ws to :3001
```

## Architecture

```text
React 19 + Vite  ── REST + WebSocket ──┐
                                       ├─ TradingEngine (Node/Express)
                                       ├─ deterministic market simulation
                                       ├─ free-float matching engine
                                       ├─ career / negotiation / IPO modules
                                       └─ in-memory single-user state
```

## Built with Kiro

The `.kiro/` directory preserves the spec-driven development workflow:

- `specs/simulated-market` — deterministic offline pricing, NPC liquidity, and
  IPO momentum
- `specs/virtual-brokerage` — order lifecycle, free-float matching, and
  portfolio accounting
- `specs/learning-experience` — career progression, negotiation, management
  game, and UX
- `steering/product.md` — product positioning & safety guardrails
- `steering/tech.md` — architecture conventions
- `hooks/` — automated validation after task completion

## Limitations

Single-user, in-memory educational prototype. Does not model real exchange
auctions, settlement cycles, official tick tables, corporate actions beyond
those simulated, authentication, persistence, or production security. All
data, names, underwriters, and conglomerates are fictional.

## License

Educational project. Not for commercial use.
