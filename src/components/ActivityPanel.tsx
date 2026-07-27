import { useMemo, useState } from 'react'
import type { Account, Order, Stock } from '../types'

type Tab = 'holdings' | 'orders' | 'trades' | 'dividends' | 'holders' | 'academy'
interface Props { account: Account; market: Stock[]; selectedStock: Stock | null; onCancel: (id: string) => void; cancellingId: string | null }
const money = (value: number) => `${value < 0 ? '−' : ''}Rp ${new Intl.NumberFormat('id-ID').format(Math.abs(value))}`
const date = (value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
const typeLabel: Record<string, string> = { MARKET: 'Market', LIMIT: 'Limit', TAKE_PROFIT: 'Take profit', STOP_LOSS: 'Stop loss', TRAILING_STOP: 'Trailing' }

function missionsFrom(account: Account, market: Stock[]) {
  const sectors = new Set(account.holdings.map((holding) => market.find((stock) => stock.symbol === holding.symbol)?.sector).filter(Boolean))
  const progress = account.progress ?? {}
  return [
    { title: 'Make your first move', text: 'Place any simulated buy or sell order.', done: Boolean(progress.firstOrder ?? (account.orders.length > 0)), tag: 'ORDER BASICS' },
    { title: 'Set your own price', text: 'Use a limit order to control your entry price.', done: Boolean(progress.limitOrder ?? account.orders.some((order) => order.type === 'LIMIT')), tag: 'PRICE CONTROL' },
    { title: 'Manage your risk', text: 'Attach a take profit, stop loss, or trailing stop.', done: Boolean(progress.riskManaged), tag: 'RISK CONTROL' },
    { title: 'Build sector balance', text: `Hold stocks across 3 sectors. You cover ${sectors.size}.`, done: Boolean(progress.diversifiedSectors ?? sectors.size >= 3), tag: 'DIVERSIFICATION' },
  ]
}

function Status({ order }: { order: Order }) {
  return <span className={`status-pill ${order.status.toLowerCase()}`}>{order.status}</span>
}

export function ActivityPanel({ account, market, selectedStock, onCancel, cancellingId }: Props) {
  const [tab, setTab] = useState<Tab>('holdings')
  const missions = useMemo(() => missionsFrom(account, market), [account, market])
  const readiness = Math.round((missions.filter((mission) => mission.done).length / missions.length) * 100)
  const working = ['OPEN', 'PENDING', 'PARTIAL']
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'holdings', label: 'Holdings', count: account.holdings.length },
    { id: 'orders', label: 'Orders', count: account.orders.length },
    { id: 'trades', label: 'Trades', count: account.trades.length },
    { id: 'dividends', label: 'Dividends', count: account.dividends.length },
    { id: 'holders', label: selectedStock ? `${selectedStock.symbol} Holders` : 'Holders' },
    { id: 'academy', label: 'Academy' },
  ]

  return (
    <section className="panel activity-panel">
      <div className="tabs" role="tablist" aria-label="Portfolio details">
        {tabs.map((item) => (
          <button role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} key={item.id} onClick={() => setTab(item.id)}>
            {item.label}{item.count !== undefined && <span>{item.count}</span>}{item.id === 'academy' && <em>{readiness}%</em>}
          </button>
        ))}
      </div>
      <div className="tab-content" role="tabpanel">
        {tab === 'holdings' && (account.holdings.length ? (
          <div className="table-scroll"><table>
            <thead><tr><th>Stock</th><th>Lots</th><th>Avg. price</th><th>Last</th><th>Market value</th><th>Unrealized P&amp;L</th></tr></thead>
            <tbody>{account.holdings.map((row) => (
              <tr key={row.symbol}>
                <td><b>{row.symbol}</b><small>{row.availableLots} available</small></td>
                <td>{row.lots}</td><td>{money(row.averagePrice)}</td><td>{money(row.lastPrice)}</td><td>{money(row.marketValue)}</td>
                <td className={row.unrealizedPnl >= 0 ? 'gain' : 'loss'}><b>{money(row.unrealizedPnl)}</b><small>{row.unrealizedPercent.toFixed(2)}%</small></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty label="No holdings yet" text="Use the order ticket to make your first simulated investment." />)}

        {tab === 'orders' && (account.orders.length ? (
          <div className="table-scroll"><table>
            <thead><tr><th>Time</th><th>Stock</th><th>Side / Type</th><th>Price / Trigger</th><th>Matched</th><th>Status</th><th /></tr></thead>
            <tbody>{account.orders.map((row) => (
              <tr key={row.id}>
                <td>{date(row.createdAt)}</td>
                <td><b>{row.symbol}</b></td>
                <td><span className={row.side === 'BUY' ? 'gain' : 'loss'}>{row.side}</span><small>{typeLabel[row.type] ?? row.type}</small></td>
                <td>{money(row.price)}{row.triggerPrice ? <small>trig {money(row.triggerPrice)}</small> : row.trailPercent ? <small>trail {row.trailPercent}%</small> : null}</td>
                <td>{row.matchedLots} / {row.lots} lots</td>
                <td><Status order={row} />{row.rejectionReason && <small className="reason">Why: {row.rejectionReason}</small>}</td>
                <td>{working.includes(row.status.toUpperCase()) && <button className="text-button" onClick={() => onCancel(row.id)} disabled={cancellingId === row.id}>{cancellingId === row.id ? '…' : 'Cancel'}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty label="No orders yet" text="Submitted, pending, and rejected orders appear here with a clear explanation." />)}

        {tab === 'trades' && (account.trades.length ? (
          <div className="table-scroll"><table>
            <thead><tr><th>Matched</th><th>Stock</th><th>Side</th><th>Price</th><th>Lots</th><th>Fee</th><th>Value</th></tr></thead>
            <tbody>{account.trades.map((row) => (
              <tr key={row.id}>
                <td>{date(row.executedAt)}</td><td><b>{row.symbol}</b></td>
                <td className={row.side === 'BUY' ? 'gain' : 'loss'}>{row.side}</td>
                <td>{money(row.price)}</td><td>{row.lots}</td><td>{money(row.fee)}</td><td>{money(row.price * row.lots * 100)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty label="No matches yet" text="Matched orders and their simulated brokerage fees will appear here." />)}

        {tab === 'dividends' && (account.dividends.length ? (
          <div className="table-scroll"><table>
            <thead><tr><th>Paid</th><th>Stock</th><th>Per share</th><th>Shares</th><th>Amount</th></tr></thead>
            <tbody>{account.dividends.map((row) => (
              <tr key={row.id}>
                <td>{date(row.paidAt)}</td><td><b>{row.symbol}</b></td>
                <td>{money(row.perShare)}</td><td>{new Intl.NumberFormat('id-ID').format(row.shares)}</td>
                <td className="gain"><b>{money(row.amount)}</b></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty label="No dividends yet" text="Hold dividend-paying stocks across an ex-date (skip days) to receive simulated cash dividends." />)}

        {tab === 'holders' && (selectedStock ? (
          <div className="holders-view">
            <div className="holders-head">
              <div><b>{selectedStock.symbol}</b> shareholder composition <small>(holders ≥ 1%; own ≥ 51% to become pengendali)</small></div>
              {selectedStock.userControls && <span className="control-flag">You are the controller</span>}
            </div>
            <div className="table-scroll"><table>
              <thead><tr><th>Shareholder</th><th>Ownership</th><th /></tr></thead>
              <tbody>{[...selectedStock.shareholders].sort((a, b) => b.percent - a.percent).map((h) => (
                <tr key={h.name}>
                  <td><b>{h.name}</b></td>
                  <td>{h.percent}%</td>
                  <td style={{ width: '40%' }}><span className="holder-bar" style={{ width: `${h.percent}%` }} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          </div>
        ) : <Empty label="Select a stock" text="Pick a stock to see its shareholder composition." />)}

        {tab === 'academy' && (
          <div className="academy">
            <div className="readiness">
              <div className="readiness-ring" style={{ '--progress': `${readiness * 3.6}deg` } as React.CSSProperties}><span>{readiness}%</span></div>
              <div>
                <span className="eyebrow">TRADER READINESS</span>
                <h2>{readiness === 100 ? 'Foundation complete' : 'Build confident habits'}</h2>
                <p>Complete practical missions using the simulator. Progress is educational, not investment advice.</p>
              </div>
            </div>
            <div className="missions">{missions.map((mission, index) => (
              <article className={mission.done ? 'complete' : ''} key={mission.title}>
                <span className="mission-number">{mission.done ? '✓' : String(index + 1).padStart(2, '0')}</span>
                <div><small>{mission.tag}</small><h3>{mission.title}</h3><p>{mission.text}</p></div>
              </article>
            ))}</div>
            <div className="concept-grid">
              <div><b>01</b><span><strong>Lot size</strong>One IDX-style lot is 100 shares.</span></div>
              <div><b>02</b><span><strong>Trailing stop</strong>Follows price up, then exits after a set retracement.</span></div>
              <div><b>03</b><span><strong>Suspend &amp; FCA</strong>Halted or special-monitoring stocks limit how you can trade.</span></div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function Empty({ label, text }: { label: string; text: string }) {
  return <div className="empty-state"><span>◎</span><h3>{label}</h3><p>{text}</p></div>
}
