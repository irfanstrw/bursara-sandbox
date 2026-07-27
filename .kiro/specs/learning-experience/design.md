# Design — Learning Experience & Career

## UI layout

The interface is a compact 16:9 trading workstation. A watchlist selects a
symbol; the workspace shows a chart (candlestick/line) + orderbook + order
ticket; the right rail displays account summary + news; the bottom panel
shows holdings, orders, and trades.

Overlay panels (IPO Center, Career, Negotiation, Management) open as full-
screen modals with their own focused UIs.

## Career system

Two switchable MODES:

### Trader (buy-side ladder)

Missions auto-verify against real `CareerMetrics`:
- realizedPnl, tradeCount, profitableSectors, heldSectors, ipoAllotments,
  isController

Ranks: Retail → Trainee → Junior Analyst → Analyst → Associate → Underwriter
→ Lead Underwriter. Each requires XP (from missions) + certifications (WPPE,
CFA1, WPEE) + specific missions completed. Ranks pay a daily salary.

XP progress bar is segment-based (measured between current rank floor and next
rank requirement) so it never overflows.

### Underwriter (IB toggle)

A standalone mode the player can activate at any time without grinding. They
immediately become an underwriter with a fixed salary and can:
- Browse upcoming/booking IPOs and choose which to mandate
- Pick a distribution strategy (which day, goreng first vs direct)
- Receive locked underwriter shares at the offer price
- Shares are under lock-up (~22 trading days), then released with a news notice

## Owner negotiation

An algorithmic haggling system (not templates). The owner starts with an ask
premium that depends on company size/quality. The user names a premium % via
a slider + quick buttons; the owner responds algorithmically:
- **Accept**: user's offer ≥ owner's reservation (ask softened by rapport +
  rounds)
- **Counter**: owner meets partway, lowering their ask toward the offer
- **Hold**: gap is too wide, owner explains what's needed

Additional topics: basa-basi (builds rapport, softens ask), board seat
(requires ≥5% ownership), backdoor listing (requires ≥20% + rapport).

Deals transfer the founder's block, file an insider report, and make the
user the new Pengendali.

## Controller management

Once in control, a dedicated Management page exposes operational actions:
- Add machine, hire, marketing, R&D, expand plant (operational)
- Buyback, declare dividend, issue bonds (capital)
- Improve ESG (governance)

Each action costs treasury cash and improves specific metrics (revenue,
margin, capacity, ESG). `revalueFromOps()` feeds improved fundamentals back
into a fair-value model that nudges the market price.

## Error handling

Rejected orders, failed negotiations, and insufficient funds all surface
clear messages via a toast alert. Failed states remain visible in history
for learning.
