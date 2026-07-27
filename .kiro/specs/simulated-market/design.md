# Design — Simulated Market

## Core engine

`TradingEngine` owns an in-memory map of 170+ `InstrumentState` objects.
Each starts from a manually-stored reference snapshot used only to seed a
deterministic simulation (DailySeries via buildDailySeries). A seeded PRNG
(mulberry32) makes the path reproducible on reset.

## Clock & session

A simulated WIB clock models pre-open (08:45), open (09:00–12:00), break,
and second session (13:30–15:00). The engine advances in 5-minute buckets,
revealing intraday candles progressively. Time-skip actions (+30m, +1d, +1w)
are exposed via REST.

## Price model

- **Intraday path**: a per-symbol buildIntraday() generates a smooth open→close
  path per day. A transient `impactPct` field is layered on for news, NPC flow,
  and IPO momentum.
- **User flow**: the `fill()` routine computes a `dayFrac` (signed net user
  demand / daily budget × dryness multiplier) mapped onto the ARA/ARB band.
  A directional guard ensures buys never lower and sells never raise the price.
- **Pinning**: when the user moves a stock (via buy/sell or corner), the
  pinnedPrice carries as the next day's reference, enabling multi-day ARA/ARB
  lock (berjilid).
- **Dry-float sensitivity**: as the user absorbs the circulating float, the
  dryness multiplier rises (up to 4×), making thinly-held stocks very easy to
  move; fully-cornered stocks can be pushed with pure demand pressure (no
  matched shares required).

## NPC activity (smart money)

`simulateInstitutionalFlow()` runs once per new day per stock. A signal
(quality fundamentals + random draw) is passed through a liquidity-shaped
filter: HIGH = frequent, small, mean-reverting moves; LOW = infrequent,
large, erratic moves. NPC daily volume is accumulated into the displayed
tape. Occasional large blocks generate INSIDER news items.

## IPO lifecycle

IPOs progress through BOOKBUILDING → ALLOTMENT → LISTING (managed in
processDayChange). Quality (prospectus + underwriter grade) drives
oversubscription, final price, and debut pop. Post-listing momentum is
injected as a pin-engine drive for ~22 trading days.

## BEI surveillance

Streaks of consecutive ARA/ARB days are tracked per instrument. 3 days
triggers a UMA news item; 5 days triggers SUSPEND. Unsuspension occurs
automatically after a configurable cooling window and resumes normal trading.

## Conglomerate sympathy

10 fictional conglomerate groups are defined in universe.ts. applyNewsImpact
ripples 35% of a single-stock news item's impact to siblings in the same
group.

## Candle timeframes

Daily OHLC history extends HISTORY_DAYS (1300) back and FUTURE_DAYS (900)
forward. Longer timeframes (1W, 1M, YTD, 1Y, 3Y, 5Y) aggregate server-side.
