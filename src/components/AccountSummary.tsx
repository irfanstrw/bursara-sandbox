import { useState } from 'react'
import type { Account, NewsItem } from '../types'
import { NewsPanel } from './NewsPanel'

const money = (value: number) => `${value < 0 ? '−' : ''}Rp ${new Intl.NumberFormat('id-ID').format(Math.abs(Math.round(value)))}`

interface Props {
  account: Account
  news: NewsItem[]
  initialCash: number
  minCash: number
  maxCash: number
  onSetCash: (value: number) => void
  onSelectStock: (symbol: string) => void
}

const PRESETS = [
  { label: '100jt', value: 100_000_000 },
  { label: '500jt', value: 500_000_000 },
  { label: '1M', value: 1_000_000_000 },
  { label: '10M', value: 10_000_000_000 },
]

export function AccountSummary({ account, news, initialCash, minCash, maxCash, onSetCash, onSelectStock }: Props) {
  const allocation = account.equity > 0 ? Math.min(100, Math.max(0, ((account.equity - account.cash) / account.equity) * 100)) : 0
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(String(initialCash))

  function commit() {
    const value = Number(draft)
    if (Number.isFinite(value) && value > 0) onSetCash(Math.max(minCash, Math.min(maxCash, value)))
    setEditing(false)
  }

  return (
    <aside className="account-rail">
      <section className="panel account-card">
        <div className="panel-heading">
          <div><span className="eyebrow">VIRTUAL ACCOUNT</span><h2>Portfolio</h2></div>
          <button className="config-cash" onClick={() => { setDraft(String(initialCash)); setEditing((v) => !v) }} title="Set starting balance">⚙ Balance</button>
        </div>

        {editing && (
          <div className="cash-config">
            <label>Starting balance (resets sandbox)
              <input type="number" min={minCash} max={maxCash} step={1_000_000} value={draft} onChange={(e) => setDraft(e.target.value)} />
            </label>
            <div className="cash-presets">
              {PRESETS.map((p) => <button key={p.value} type="button" onClick={() => setDraft(String(p.value))}>{p.label}</button>)}
            </div>
            <div className="cash-actions">
              <button type="button" className="primary-button buy" onClick={commit}>Apply &amp; reset</button>
              <button type="button" className="ghost-button" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        )}

        <div className="equity-block"><small>Total equity</small><strong>{money(account.equity)}</strong><span className={account.unrealizedPnl >= 0 ? 'gain' : 'loss'}>{account.unrealizedPnl >= 0 ? '+' : ''}{money(account.unrealizedPnl)} unrealized</span></div>
        <div className="account-metrics">
          <div><small>Cash balance</small><b>{money(account.cash)}</b></div>
          <div><small>Buying power</small><b>{money(account.buyingPower)}</b></div>
          <div><small>Realized P&amp;L</small><b className={account.realizedPnl >= 0 ? 'gain' : 'loss'}>{money(account.realizedPnl)}</b></div>
          <div><small>Dividends</small><b className="gain">{money(account.totalDividends)}</b></div>
        </div>
        <div className="allocation"><div><span>Capital deployed</span><b>{allocation.toFixed(0)}%</b></div><div className="progress-track"><span style={{ width: `${allocation}%` }}/></div><small>{account.holdings.length} active position{account.holdings.length === 1 ? '' : 's'}</small></div>
      </section>

      <NewsPanel news={news} onSelect={onSelectStock} />
    </aside>
  )
}
