# Design — Virtual Brokerage

## Authority

The backend (`TradingEngine`) is the single source of truth. The browser
receives snapshots via REST + WebSocket and never mutates cash, positions,
or holdings.

## Order lifecycle

1. `submit()` validates, stores, and immediately attempts to fill.
2. `tryFill()` checks marketability; delegates to `fill()`.
3. `fill()` computes demand-vs-budget flow, determines an `endPrice` within
   the ARA/ARB band, and executes at the average of start and end. A
   directional guard (buy ≥ last, sell ≤ last) prevents paradoxical moves.
4. If no float is available (dry stock), a pressure-only path still pins the
   price toward ARA/ARB so the order remains OPEN/PARTIAL and keeps pushing
   the next day.
5. `workOpenOrders()` re-attempts all working orders each new session,
   enabling multi-day accumulation/distribution (ARA/ARB berjilid).

## Free-float matching model

- Each stock has a registered free-float pool. Buying absorbs shares from
  this pool; selling releases them back.
- A daily budget (fraction of float × liquidity tier) caps how much can
  change hands per session.
- Dryness multiplier (1×→4×) amplifies price sensitivity as float is
  cornered, so small-cap / thin-float stocks move far more easily.
- The cap table always sums to 100% by using the public float line as the
  balancing item, absorbing rounding residuals.

## Advanced order types

- TAKE_PROFIT / STOP_LOSS rest as PENDING, convert to OPEN when triggered.
- TRAILING_STOP tracks the best price and triggers on retracement.
- MARKET orders chase ARA/ARB day-to-day for multi-session sweeps.

## IPO subscription

- During BOOKBUILDING: cash is reserved at the high end of the price range.
- On ALLOTMENT: demand-driven oversubscription ratio + underwriter quality
  determine scaling; surplus is refunded; allotment % is clearly reported.
- On LISTING: shares are credited at the final price and debut momentum is
  applied.

## Underwriter lock-up

- Shares allocated to an underwriter mandate are LOCKED (counted in
  `reservedSellShares`) and cannot be sold until the lock-up window elapses
  (~22 trading days). On expiry, a news item announces the unlock and the
  shares become tradeable.

## Fees

BUY average cost includes the simulated entry fee. SELL realized P&L uses
net proceeds after the simulated exit fee, teaching that even a flat price
can result in a loss due to transaction costs.
