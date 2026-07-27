# Requirements — Virtual Brokerage

## Goal

Let learners practice an order lifecycle and portfolio accounting with
virtual funds only.

## Acceptance criteria

1. WHEN a new sandbox starts THEN the account SHALL contain Rp100,000,000
   virtual cash and no holdings.
2. WHEN a valid market order is submitted THEN it SHALL fill at the current
   simulated offer for BUY or bid for SELL.
3. WHEN a limit order crosses the current simulated quote THEN it SHALL fill;
   otherwise it SHALL remain OPEN until a later tick crosses it or the user
   cancels it.
4. The engine SHALL apply configurable simulated buy and sell fees.
5. WHEN an order exceeds buying power, violates price increments, has invalid
   lots, or sells unavailable shares THEN it SHALL be REJECTED with a reason.
6. Open BUY orders SHALL reserve buying power and open SELL orders SHALL
   reserve available holdings.
7. Holdings SHALL expose average price, market value, available lots, and
   unrealized P&L.
8. A sandbox reset SHALL restore cash, positions, orders, trades, and the
   deterministic market path.
