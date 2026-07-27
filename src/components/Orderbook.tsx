import type { Stock } from '../types'

const fmt = (value: number) => new Intl.NumberFormat('id-ID').format(value)

export function Orderbook({ stock, onPick }: { stock: Stock; onPick: (price: number) => void }) {
  if (stock.status === 'SUSPEND') {
    return <div className="orderbook orderbook--halted">Order book unavailable — stock suspended</div>
  }
  const bids = stock.bids.slice(0, 5)
  const asks = stock.asks.slice(0, 5)
  const maxLots = Math.max(1, ...bids.map((l) => l.lots), ...asks.map((l) => l.lots))
  const lockedAra = stock.offer === 0 && stock.last >= stock.ara
  const lockedArb = stock.bid === 0 && stock.last <= stock.arb

  return (
    <div className="orderbook" aria-label="Order book">
      <div className="ob-col ob-bids">
        <div className="ob-head"><span>Bid Lot</span><span>Bid</span></div>
        {lockedArb && <div className="ob-lock arb">🔒 ARB — no buyers left</div>}
        {bids.map((level) => (
          <button key={`b${level.price}`} className="ob-row bid" onClick={() => onPick(level.price)} title="Use this price">
            <span className="ob-depth" style={{ width: `${(level.lots / maxLots) * 100}%` }} />
            <span className="ob-lots">{fmt(level.lots)}</span>
            <span className="ob-price gain">{fmt(level.price)}</span>
          </button>
        ))}
      </div>
      <div className="ob-col ob-asks">
        <div className="ob-head"><span>Offer</span><span>Offer Lot</span></div>
        {lockedAra && <div className="ob-lock ara">🔒 ARA — no sellers left</div>}
        {asks.map((level) => (
          <button key={`a${level.price}`} className="ob-row ask" onClick={() => onPick(level.price)} title="Use this price">
            <span className="ob-depth ask" style={{ width: `${(level.lots / maxLots) * 100}%` }} />
            <span className="ob-price loss">{fmt(level.price)}</span>
            <span className="ob-lots">{fmt(level.lots)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
