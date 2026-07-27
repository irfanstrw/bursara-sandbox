import { useMemo, useState } from 'react'
import type { Stock } from '../types'

interface WatchlistProps {
  stocks: Stock[]
  selected: string
  onSelect: (symbol: string) => void
}

const formatPrice = (value: number) => new Intl.NumberFormat('id-ID').format(value)
const formatVolume = (value: number) => value >= 1_000_000
  ? `${(value / 1_000_000).toFixed(1)}M`
  : `${(value / 1_000).toFixed(0)}K`

type Filter = 'ALL' | 'ACTIVE' | 'SUSPEND'
type CapFilter = 'ALL' | 'LARGE' | 'MID' | 'SMALL'

export function Watchlist({ stocks, selected, onSelect }: WatchlistProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [capFilter, setCapFilter] = useState<CapFilter>('ALL')

  const visible = useMemo(() => {
    const term = query.trim().toUpperCase()
    return stocks.filter((stock) => {
      if (filter !== 'ALL' && stock.status !== filter) return false
      if (capFilter !== 'ALL' && stock.capCategory !== capFilter) return false
      if (!term) return true
      return stock.symbol.includes(term) || stock.name.toUpperCase().includes(term)
    })
  }, [stocks, query, filter, capFilter])

  const filters: Filter[] = ['ALL', 'ACTIVE', 'SUSPEND']
  const capFilters: { id: CapFilter; label: string }[] = [
    { id: 'ALL', label: 'All caps' }, { id: 'LARGE', label: 'Large' }, { id: 'MID', label: 'Mid' }, { id: 'SMALL', label: 'Small' },
  ]

  return (
    <aside className="panel watchlist" aria-label="Stock watchlist">
      <div className="panel-heading">
        <div><span className="eyebrow">MARKET</span><h2>Watchlist</h2></div>
        <span className="count-chip">{visible.length}/{stocks.length}</span>
      </div>
      <div className="watchlist-search">
        <input placeholder="Search symbol or name" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search stocks" />
      </div>
      <div className="watchlist-filters" role="group" aria-label="Filter by status">
        {filters.map((item) => (
          <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>
        ))}
      </div>
      <div className="watchlist-filters cap" role="group" aria-label="Filter by market cap">
        {capFilters.map((item) => (
          <button key={item.id} className={capFilter === item.id ? 'active' : ''} onClick={() => setCapFilter(item.id)}>{item.label}</button>
        ))}
      </div>
      <div className="watchlist-columns" aria-hidden="true"><span>Symbol</span><span>Last / Change</span></div>
      <div className="watchlist-items">
        {visible.map((stock) => {
          const positive = stock.changePercent >= 0
          const suspended = stock.status === 'SUSPEND'
          return (
            <button
              className={`stock-row ${selected === stock.symbol ? 'selected' : ''}`}
              key={stock.symbol}
              onClick={() => onSelect(stock.symbol)}
              aria-pressed={selected === stock.symbol}
            >
              <div className="stock-identity">
                <b>{stock.symbol} {stock.status !== 'ACTIVE' && <i className={`mini-badge status-${stock.status.toLowerCase()}`}>{stock.status}</i>}</b>
                <small>{stock.name}</small>
                <em>{stock.sector}</em>
              </div>
              <div className="stock-quote">
                <b>{suspended ? '—' : formatPrice(stock.last)}</b>
                <span className={positive ? 'gain' : 'loss'}>{suspended ? 'halted' : `${positive ? '+' : ''}${stock.changePercent.toFixed(2)}%`}</span>
                <small>Vol {formatVolume(stock.volume)}</small>
              </div>
            </button>
          )
        })}
        {visible.length === 0 && <p className="watchlist-empty">No stocks match your search.</p>}
      </div>
    </aside>
  )
}
