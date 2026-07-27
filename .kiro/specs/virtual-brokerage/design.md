# Design — Virtual Brokerage

The backend is authoritative. `TradingEngine` validates every request,
reserves resources through open-order calculations, fills eligible orders,
and derives account snapshots. The browser receives snapshots and never
changes cash or holdings itself.

Market orders are represented internally as immediately marketable limit
orders at the current simulated quote. Limit BUY orders fill when their
price is at least the offer; limit SELL orders fill when their price is at
most the bid. Non-crossing orders remain open and are reevaluated after each
tick.

BUY average cost includes the simulated entry fee. SELL realized P&L uses
net proceeds after the simulated exit fee. This creates a useful lesson:
even a flat price can result in a small loss because transaction fees exist.

Persistence and authentication are intentionally outside this portfolio
prototype. Restarting the server starts a fresh single-user sandbox.
