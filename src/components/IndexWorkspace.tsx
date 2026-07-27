import { useState } from 'react'
import type { Candle, IndexQuote, Timeframe } from '../types'
import { PriceChart, type ChartMode } from './PriceChart'

interface Props {
  indexQuote: IndexQuote | null
  candles: Candle[]
  timeframe: Timeframe
  timeframes: Timeframe[]
  onTimeframe: (timeframe: Timeframe) => void
  chartLoading: boolean
}

const num = (value: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

export function IndexWorkspace({ indexQuote, candles, timeframe, timeframes, onTimeframe, chartLoading }: Props) {
  const [chartMode, setChartMode] = useState<ChartMode>('line')
  const up = (indexQuote?.changePercent ?? 0) >= 0

  return (
    <main className="workspace workspace--index">
      <section className="panel chart-panel">
        <div className="instrument-header">
          <div className="instrument-id">
            <span className="eyebrow">COMPOSITE INDEX · SIMULATED</span>
            <h2>IHSG <small>Indeks Harga Saham Gabungan</small></h2>
            <div className="badge-row"><span className="board-badge status-active">INDEX</span><span className="day-range">Educational composite of active simulated stocks</span></div>
          </div>
          <div className="instrument-price">
            <b>{indexQuote ? num(indexQuote.value) : '—'}</b>
            <span className={up ? 'gain' : 'loss'}>{up ? '+' : ''}{indexQuote ? num(indexQuote.change) : '—'} ({up ? '+' : ''}{indexQuote?.changePercent.toFixed(2) ?? '0.00'}%)</span>
          </div>
        </div>
        <div className="chart-toolbar">
          <div className="timeframe-tabs" role="tablist" aria-label="Chart timeframe">
            {timeframes.map((frame) => (
              <button key={frame} role="tab" aria-selected={timeframe === frame} className={timeframe === frame ? 'active' : ''} onClick={() => onTimeframe(frame)}>{frame}</button>
            ))}
          </div>
          <div className="chart-mode" role="group" aria-label="Chart type">
            <button className={chartMode === 'candle' ? 'active' : ''} onClick={() => setChartMode('candle')}>▉ Candle</button>
            <button className={chartMode === 'line' ? 'active' : ''} onClick={() => setChartMode('line')}>〜 Line</button>
          </div>
        </div>
        <div className="chart-wrap" aria-label={`IHSG ${timeframe} ${chartMode} chart`}>
          <PriceChart candles={candles} mode={chartMode} loading={chartLoading} />
        </div>
      </section>
      <section className="panel index-note">
        <span className="eyebrow">ABOUT THIS INDEX</span>
        <p>IHSG here is a simulated composite: the average daily performance of all active sandbox stocks, indexed to a base value. It is for learning how a market index moves — it is not the real IDX Composite and is not investment advice.</p>
      </section>
    </main>
  )
}
