# Tasks — Virtual Brokerage

- [x] Implement virtual cash (Rp 1 T default), positions, and account equity
- [x] Validate symbols, side, lots, price increment, funds, holdings, and stock status
- [x] Support MARKET, LIMIT, TAKE_PROFIT, STOP_LOSS, and TRAILING_STOP orders
- [x] Implement free-float matching with daily budget and dryness multiplier
- [x] Implement demand-driven pressure (push price even with zero matched shares)
- [x] Add directional guard: buy never lowers, sell never raises
- [x] Reserve cash (LIMIT buys) and shares (sells + lock-up) for working orders
- [x] Apply simulated buy and sell fees; record transactions and realized P&L
- [x] Support cancellation and preserve already-matched partial fills
- [x] Implement IPO subscription, allotment, refund, and listing-day credit
- [x] Implement underwriter mandate allocation with lock-up (~22 days)
- [x] Ensure shareholder cap table always totals exactly 100%
- [x] Support complete sandbox reset restoring all state
- [x] Expose account state through REST and WebSocket snapshots
