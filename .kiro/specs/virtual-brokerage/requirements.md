# Requirements — Virtual Brokerage

## Goal

Let learners experience a full order lifecycle, free-float matching,
portfolio accounting, and IPO participation with virtual funds only.

## Acceptance criteria

1. WHEN a new sandbox starts THEN the account SHALL contain Rp 1 T virtual
   cash and no holdings.
2. WHEN a valid market order is submitted THEN it SHALL fill up to the
   available daily float budget at the demand-driven price, pinning the stock
   toward ARA (buy) or ARB (sell).
3. WHEN float is fully cornered THEN a BUY SHALL still push the price up via
   demand pressure without requiring matched shares.
4. A buy SHALL never lower the price; a sell SHALL never raise it.
5. The engine SHALL support MARKET, LIMIT, TAKE_PROFIT, STOP_LOSS, and
   TRAILING_STOP order types.
6. The engine SHALL apply configurable simulated buy and sell fees.
7. WHEN an order exceeds buying power, violates price increments, has invalid
   lots, sells unavailable shares, or targets a SUSPENDED stock THEN it
   SHALL be REJECTED with a clear reason.
8. Open BUY orders (LIMIT only) SHALL reserve buying power; open SELL orders
   SHALL reserve available holdings including underwriter lock-up shares.
9. Holdings SHALL expose average price, market value, available lots,
   unrealized P&L, and a sector attribution.
10. Shareholder composition SHALL always total exactly 100%.
11. IPO subscription SHALL reserve funds during book-building, allot shares
    proportionally on close, and credit shares at listing.
12. A sandbox reset SHALL restore cash, positions, orders, trades, career,
    and the deterministic market path.
