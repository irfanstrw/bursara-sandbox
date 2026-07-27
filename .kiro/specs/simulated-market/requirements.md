# Requirements — Simulated Market

## Goal

Provide a believable, repeatable market feed without a live IDX API.

## Acceptance criteria

1. WHEN the server starts THEN it SHALL load a static reference price,
   bid, offer, sector, and illustrative volume for every supported stock.
2. WHILE the simulated session is open THEN it SHALL produce a new tick
   every two seconds.
3. WHEN a tick is generated THEN price movement SHALL follow configured
   educational price increments and SHALL never become zero or negative.
4. WHEN the same seed is reset THEN the generated price path SHALL repeat.
5. WHEN the browser is connected THEN ticks SHALL arrive through WebSocket
   without refreshing the page.
6. The system SHALL make no external market-data request at runtime.
7. The UI SHALL label the feed, prices, and executions as simulated.
