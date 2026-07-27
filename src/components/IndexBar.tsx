import type { IndexQuote, Stock } from '../types'

interface Props {
  index: IndexQuote | null
  selectedIsIndex: boolean
  onSelectIndex: () => void
  gainers: Stock[]
  losers: Stock[]
  onSelectStock: (symbol: string) => void
}

const num = (value: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

export function IndexBar({ index, selectedIsIndex, onSelectIndex, gainers, losers, onSelectStock }: Props) {
  const up = (index?.changePercent ?? 0) >= 0
  return (
    <section className="index-bar">
      <button className={`index-quote ${selectedIsIndex ? 'active' : ''}`} onClick={onSelectIndex} title="View IHSG index chart">
        <div className="index-id"><span className="eyebrow">INDEX</span><b>IHSG</b><em>Composite (simulated)</em></div>
        <div className="index-value">
          <b>{index ? num(index.value) : '—'}</b>
          <span className={up ? 'gain' : 'loss'}>{up ? '▲' : '▼'} {index ? num(Math.abs(index.change)) : '—'} ({up ? '+' : ''}{index?.changePercent.toFixed(2) ?? '0.00'}%)</span>
        </div>
      </button>

      <div className="trending">
        <TrendGroup label="Top Gainers" tone="gain" rows={gainers} onSelect={onSelectStock} />
        <TrendGroup label="Top Losers" tone="loss" rows={losers} onSelect={onSelectStock} />
      </div>
    </section>
  )
}

function TrendGroup({ label, tone, rows, onSelect }: { label: string; tone: 'gain' | 'loss'; rows: Stock[]; onSelect: (s: string) => void }) {
  return (
    <div className="trend-group">
      <span className="trend-title">{label}</span>
      <div className="trend-rows">
        {rows.map((stock) => (
          <button key={stock.symbol} className="trend-row" onClick={() => onSelect(stock.symbol)} title={stock.name}>
            <b>{stock.symbol}</b>
            <span className={tone}>{stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%</span>
          </button>
        ))}
        {rows.length === 0 && <span className="trend-empty">—</span>}
      </div>
    </div>
  )
}
