# Requirements — Simulated Market

## Goal

Provide a believable, repeatable IDX-style market feed without any live API
connection — including realistic NPC activity, IPO lifecycle, BEI surveillance,
and conglomerate sympathy.

## Acceptance criteria

1. WHEN the server starts THEN it SHALL load 170+ static reference prices with
   board, sector, market cap, liquidity tier, and fundamentals for each symbol.
2. WHILE the simulated session is open THEN it SHALL produce a new tick every
   two seconds advancing the intraday clock.
3. Price movement SHALL follow ARA/ARB bands (≤200: 35%, 200–5000: 25%,
   >5000: 20%) and SHALL never freeze — even at Rp 1 (always ≥ +1 tick of
   headroom on ARA).
4. WHEN the same seed is reset THEN the generated price path SHALL repeat.
5. NPC institutional flow SHALL run each day, scaling by liquidity: HIGH-
   liquidity names trade actively with small, mean-reverting moves;
   LOW-liquidity names trade sparsely with erratic, larger moves.
6. NPC volume SHALL be reflected in the displayed tape per bucket.
7. Insider reports SHALL be generated when a major holder accumulates or
   distributes a significant block.
8. IPO listings SHALL carry post-debut momentum for ~1 trading month (strong =
   chain ARA, weak = chain ARB).
9. Conglomerate news SHALL ripple a fraction of impact to sibling stocks.
10. BEI surveillance SHALL flag UMA at 3-day ARA/ARB streaks and SUSPEND at 5,
    lifting automatically after a cooling-down period.
11. The system SHALL make no external market-data request at runtime.
12. The UI SHALL clearly label prices and executions as simulated.
