# Design — Simulated Market

`TradingEngine` owns an in-memory map of instruments. Each instrument starts
from a manually stored reference snapshot. The snapshot is only an anchor;
it is not represented as a live quote.

Every two seconds the server advances a seeded linear-congruential random
number generator. It converts the next values into a movement from -2 to +2
educational ticks, updates bid/offer around the new last price, and increases
illustrative volume. Because the random state resets to the same seed, demos
can be reproduced.

The server broadcasts the complete instrument list through `/ws`. The React
client keeps the last 30 points per symbol for a short intraday-style chart.
No pricing logic exists in the browser.

This intentionally favors deterministic behavior and demo reliability over
market realism. It does not model auctions, halts, corporate actions,
liquidity depth, or official exchange price rules.
