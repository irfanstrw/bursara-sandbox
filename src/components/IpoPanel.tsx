import { useState } from 'react'
import type { IpoView } from '../types'

interface Props {
  ipos: IpoView[]
  onSubscribe: (symbol: string, lots: number) => void
  onClose: () => void
}

const money = (value: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`
const STATUS_LABEL: Record<string, string> = {
  UPCOMING: 'Upcoming', BOOKBUILDING: 'Book-building open', ALLOTMENT: 'Allotment', LISTED: 'Listed',
}
const GRADE_LABEL: Record<string, string> = { TOP: 'Top-tier', MID: 'Mid-tier', WEAK: 'Weak' }

export function IpoPanel({ ipos, onSubscribe, onClose }: Props) {
  const [lotsBySymbol, setLots] = useState<Record<string, number>>({})

  return (
    <div className="ipo-overlay" role="dialog" aria-label="IPO center">
      <div className="ipo-modal">
        <div className="ipo-header">
          <div><span className="eyebrow">PRIMARY MARKET</span><h2>IPO Center</h2></div>
          <button className="ghost-button" onClick={onClose}>Close</button>
        </div>
        <p className="ipo-note">Subscribe during book-building. If oversubscribed, allotment is scaled back and the balance refunded. Shares are credited to your portfolio on listing day. All fictional.</p>
        <div className="ipo-list">
          {ipos.map((ipo) => {
            const lots = lotsBySymbol[ipo.symbol] ?? 1
            const canSub = ipo.status === 'BOOKBUILDING'
            return (
              <div key={ipo.symbol} className={`ipo-card status-${ipo.status.toLowerCase()}`}>
                <div className="ipo-top">
                  <div><b>{ipo.symbol}</b><small>{ipo.name}</small></div>
                  <span className={`ipo-status ${ipo.status.toLowerCase()}`}>{STATUS_LABEL[ipo.status]}</span>
                </div>
                <div className="ipo-underwriter">
                  <span className={`uw-badge grade-${ipo.underwriterGrade.toLowerCase()}`}>{GRADE_LABEL[ipo.underwriterGrade] ?? ipo.underwriterGrade}</span>
                  <span className="uw-name">Lead: {ipo.underwriterName}</span>
                </div>
                <div className="ipo-facts">
                  <div><small>Price range</small><b>{money(ipo.priceLow)}–{money(ipo.priceHigh)}</b></div>
                  <div><small>Final price</small><b>{ipo.finalPrice ? money(ipo.finalPrice) : '—'}</b></div>
                  <div><small>Offered</small><b>{(ipo.sharesOffered / 1_000_000).toFixed(0)}M shares</b></div>
                  <div><small>Prospectus</small><b>{ipo.prospectusScore}/100</b></div>
                  <div><small>Retail allot.</small><b>{ipo.retailAllotmentPct}%</b></div>
                  <div><small>Book close</small><b>{ipo.bookCloseDate}</b></div>
                  <div><small>Listing</small><b>{ipo.listingDate}</b></div>
                  <div><small>{ipo.status === 'LISTED' ? 'Debut return' : 'Oversubscribe'}</small>
                    <b className={ipo.status === 'LISTED' ? (ipo.listingReturn >= 0 ? 'gain' : 'loss') : ''}>
                      {ipo.status === 'LISTED' ? `${ipo.listingReturn >= 0 ? '+' : ''}${ipo.listingReturn}%` : ipo.subscriptionRatio ? `${ipo.subscriptionRatio}x` : '—'}
                    </b>
                  </div>
                </div>
                <div className="ipo-outlook"><small>Debut outlook</small> {ipo.debutOutlook}</div>
                {ipo.userSubscribedLots > 0 && (
                  <div className="ipo-sub-info">
                    Subscribed {ipo.userSubscribedLots} lots
                    {ipo.userAllottedLots > 0 ? ` · allotted ${ipo.userAllottedLots} lots (${ipo.allotmentPercent}%)` : ''}
                  </div>
                )}
                {canSub && (
                  <div className="ipo-actions">
                    <input type="number" min="1" step="1" value={lots} onChange={(e) => setLots((m) => ({ ...m, [ipo.symbol]: Math.max(1, Number(e.target.value)) }))} />
                    <button className="primary-button buy" onClick={() => onSubscribe(ipo.symbol, lots)}>Subscribe {lots} lot</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
