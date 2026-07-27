import { useMemo, useState, type FormEvent } from 'react'
import type { Account, CreateOrderPayload, Candle, OrderSide, OrderType, Stock, Timeframe } from '../types'
import { PriceChart, type ChartMode } from './PriceChart'
import { Orderbook } from './Orderbook'

interface Props {
  stock: Stock
  account: Account
  candles: Candle[]
  timeframe: Timeframe
  timeframes: Timeframe[]
  onTimeframe: (timeframe: Timeframe) => void
  chartLoading: boolean
  onSubmit: (order: CreateOrderPayload) => Promise<void>
  onManage: (symbol: string) => void
  onNegotiate: (symbol: string) => void
  submitting: boolean
  tradingOpen: boolean
  lotSize: number
  buyFeeRate: number
}

const money = (value: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`
const compact = (value: number) => {
  if (value >= 1e12) return `Rp ${(value / 1e12).toFixed(1)}T`
  if (value >= 1e9) return `Rp ${(value / 1e9).toFixed(1)}M`
  if (value >= 1e6) return `Rp ${(value / 1e6).toFixed(1)}jt`
  return `Rp ${new Intl.NumberFormat('id-ID').format(value)}`
}
const TIER_LABEL: Record<string, string> = { HIGH: 'High liquidity', MEDIUM: 'Medium liquidity', LOW: 'Low liquidity · gorengan' }
const ORDER_TYPES: { id: OrderType; label: string }[] = [
  { id: 'LIMIT', label: 'Limit' },
  { id: 'MARKET', label: 'Market' },
  { id: 'TAKE_PROFIT', label: 'Take profit' },
  { id: 'STOP_LOSS', label: 'Stop loss' },
  { id: 'TRAILING_STOP', label: 'Trailing' },
]
const PERCENTS = [10, 25, 50, 100]

const CAP_LABEL: Record<string, string> = { LARGE: 'Large cap', MID: 'Mid cap', SMALL: 'Small cap' }

export function MarketWorkspace({
  stock, account, candles, timeframe, timeframes, onTimeframe, chartLoading, onSubmit, onManage, onNegotiate, submitting, tradingOpen, lotSize, buyFeeRate,
}: Props) {
  const [side, setSide] = useState<OrderSide>('BUY')
  const [type, setType] = useState<OrderType>('LIMIT')
  const [chartMode, setChartMode] = useState<ChartMode>('candle')
  const [lots, setLots] = useState(1)
  const [price, setPrice] = useState(stock.offer)
  const [trigger, setTrigger] = useState(stock.last)
  const [trail, setTrail] = useState(5)

  const suspended = stock.status === 'SUSPEND'
  const usesTrigger = type === 'TAKE_PROFIT' || type === 'STOP_LOSS'
  const isTrailing = type === 'TRAILING_STOP'
  const usesLimit = type === 'LIMIT'

  // When ARA-locked the offer is empty (0) and when ARB-locked the bid is empty.
  // Fall back to the ceiling/floor/last so a market order still prices sensibly
  // (you'd match at the ARA ceiling when everyone wants to buy a locked stock).
  const buyRef = stock.offer > 0 ? stock.offer : stock.ara > 0 ? stock.ara : stock.last
  const sellRef = stock.bid > 0 ? stock.bid : stock.arb > 0 ? stock.arb : stock.last
  const effectivePrice = type === 'MARKET' || isTrailing || usesTrigger ? (side === 'BUY' ? buyRef : sellRef) : price
  const estimated = useMemo(() => effectivePrice * lots * lotSize, [effectivePrice, lots, lotSize])

  const holding = account.holdings.find((h) => h.symbol === stock.symbol)
  const availableLots = holding?.availableLots ?? 0

  function chooseSide(value: OrderSide) {
    setSide(value)
    setPrice(value === 'BUY' ? (stock.offer > 0 ? stock.offer : stock.ara || stock.last) : (stock.bid > 0 ? stock.bid : stock.arb || stock.last))
  }

  // Quick-size: buy = % of buying power, sell = % of available holdings.
  function applyPercent(pct: number) {
    if (side === 'BUY') {
      const refPrice = effectivePrice > 0 ? effectivePrice : stock.last
      const unit = refPrice * lotSize * (1 + buyFeeRate)
      const affordable = unit > 0 ? Math.floor((account.buyingPower * (pct / 100)) / unit) : 0
      setLots(Math.max(1, affordable))
    } else {
      setLots(Math.max(1, Math.floor(availableLots * (pct / 100))))
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const payload: CreateOrderPayload = { symbol: stock.symbol, side, type, lots }
    if (usesLimit) payload.price = price
    if (usesTrigger) payload.triggerPrice = trigger
    if (isTrailing) payload.trailPercent = trail
    await onSubmit(payload)
  }

  const disabled = submitting || suspended || !tradingOpen
  const changeUp = stock.changePercent >= 0
  const nf = new Intl.NumberFormat('id-ID')

  return (
    <main className="workspace">
      <section className="panel chart-panel">
        <div className="instrument-header">
          <div className="instrument-id">
            <span className="eyebrow">{stock.board} BOARD · {stock.sector}</span>
            <h2>{stock.symbol} <small>{stock.name}</small></h2>
            <div className="badge-row">
              <span className={`board-badge status-${stock.status.toLowerCase()}`}>{stock.status}</span>
              <span className={`liq-badge liq-${stock.liquidityTier.toLowerCase()}`}>{CAP_LABEL[stock.capCategory]} · {TIER_LABEL[stock.liquidityTier]}</span>
              {stock.msci && <span className="fund-chip msci">MSCI</span>}
              {stock.conglomerate && <span className="fund-chip conglo" title={stock.conglomerate}>🏛 {stock.conglomerate}</span>}
              {stock.userControls && <button type="button" className="fund-chip control manage-btn" onClick={() => onManage(stock.symbol)}>✓ Pengendali — Kelola perusahaan →</button>}
              <button type="button" className="fund-chip nego-btn" onClick={() => onNegotiate(stock.symbol)}>💬 Negosiasi dengan pengendali →</button>
              <span className="fund-chip">MCap {compact(stock.marketCap)}</span>
              <span className="fund-chip">Free float {stock.freeFloatPercent}%{stock.floatAbsorbedPercent >= 1 ? ` · you hold ${stock.floatAbsorbedPercent.toFixed(0)}% of float` : ''}</span>
              <span className="fund-chip">PER {stock.per}x</span>
              <span className="fund-chip">PBV {stock.pbv}x</span>
              <span className="fund-chip">Div {stock.dividendPerShare > 0 ? `${money(stock.dividendPerShare)}/shr` : '—'}</span>
            </div>
          </div>
          <div className="instrument-price">
            <b>{nf.format(stock.last)}</b>
            <span className={changeUp ? 'gain' : 'loss'}>{changeUp ? '+' : ''}{nf.format(stock.change)} ({changeUp ? '+' : ''}{stock.changePercent.toFixed(2)}%)</span>
            <small className="ohl">ARA {nf.format(stock.ara)} · ARB {nf.format(stock.arb)}</small>
          </div>
        </div>

        <div className="chart-toolbar">
          <div className="timeframe-tabs" role="tablist" aria-label="Chart timeframe">
            {timeframes.map((frame) => (
              <button key={frame} role="tab" aria-selected={timeframe === frame} className={timeframe === frame ? 'active' : ''} onClick={() => onTimeframe(frame)}>{frame}</button>
            ))}
          </div>
          <div className="chart-mode" role="group" aria-label="Chart type">
            <button className={chartMode === 'candle' ? 'active' : ''} onClick={() => setChartMode('candle')} title="Candlestick">▉ Candle</button>
            <button className={chartMode === 'line' ? 'active' : ''} onClick={() => setChartMode('line')} title="Line">〜 Line</button>
          </div>
        </div>

        <div className="chart-wrap" aria-label={`${stock.symbol} ${timeframe} ${chartMode} chart`}>
          <PriceChart candles={candles} mode={chartMode} loading={chartLoading} />
        </div>
      </section>

      <section className="panel book-ticket">
        <Orderbook stock={stock} onPick={(p) => { setType('LIMIT'); setPrice(p) }} />

        <form className="ticket" onSubmit={submit}>
          <div className="segmented side-toggle" aria-label="Order side">
            {(['BUY', 'SELL'] as const).map((value) => (
              <button type="button" key={value} className={side === value ? `active ${value.toLowerCase()}` : ''} onClick={() => chooseSide(value)}>{value}</button>
            ))}
          </div>

          <div className="type-chips" role="group" aria-label="Order type">
            {ORDER_TYPES.map((option) => (
              <button type="button" key={option.id} className={type === option.id ? 'active' : ''} onClick={() => setType(option.id)}>{option.label}</button>
            ))}
          </div>

          <div className="ticket-grid">
            <label>Lots <span className="hint">1 lot = {lotSize} shares</span>
              <input type="number" min="1" step="1" value={lots} onChange={(event) => setLots(Math.max(1, Number(event.target.value)))} required />
            </label>
            {usesLimit && (
              <label>Limit price <span className="hint">Your max/min</span>
                <input type="number" min="1" step="1" value={price} onChange={(event) => setPrice(Number(event.target.value))} required />
              </label>
            )}
            {usesTrigger && (
              <label>Trigger price <span className="hint">{type === 'TAKE_PROFIT' ? 'Take profit at' : 'Stop out at'}</span>
                <input type="number" min="1" step="1" value={trigger} onChange={(event) => setTrigger(Number(event.target.value))} required />
              </label>
            )}
            {isTrailing && (
              <label>Trail % <span className="hint">Distance from peak</span>
                <input type="number" min="0.5" max="50" step="0.5" value={trail} onChange={(event) => setTrail(Number(event.target.value))} required />
              </label>
            )}
            <div className="estimate"><span>Est. value</span><b>{money(estimated)}</b><small>Fees applied at match</small></div>
          </div>

          <div className="pct-row" role="group" aria-label="Quick size">
            <span className="pct-label">{side === 'BUY' ? '% of cash' : '% of holdings'}</span>
            {PERCENTS.map((pct) => (
              <button type="button" key={pct} className="pct-btn" onClick={() => applyPercent(pct)}>{pct === 100 ? 'Max' : `${pct}%`}</button>
            ))}
          </div>

          {stock.liquidityTier === 'LOW' && (
            <p className="ticket-note warn">Low market cap: large orders can move the price significantly (slippage). Size carefully.</p>
          )}
          {(usesTrigger || isTrailing) && (
            <p className="ticket-note">
              {type === 'TAKE_PROFIT' && 'Rests as PENDING and converts to a market order when your profit target is reached.'}
              {type === 'STOP_LOSS' && 'Rests as PENDING and triggers a protective exit when price crosses your stop.'}
              {isTrailing && 'Trails the best price and triggers once price retraces by your set distance.'}
            </p>
          )}

          <button className={`primary-button ${side.toLowerCase()}`} disabled={disabled}>
            {suspended ? 'TRADING SUSPENDED' : !tradingOpen ? 'MARKET CLOSED' : submitting ? 'Submitting…' : `${side} ${lots} LOT${lots > 1 ? 'S' : ''} · ${stock.symbol}`}
          </button>
        </form>
      </section>
    </main>
  )
}
