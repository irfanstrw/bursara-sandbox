import { useEffect, useRef } from 'react'
import {
  AreaSeries,
  CandlestickSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts'
import type { Candle } from '../types'

export type ChartMode = 'candle' | 'line'

interface Props {
  candles: Candle[]
  mode: ChartMode
  loading: boolean
}

const UP = '#26c281'
const DOWN = '#ff5b6e'
const LINE = '#39a0ff'

export function PriceChart({ candles, mode, loading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Area'> | null>(null)

  // One effect owns the full chart + series lifecycle, keyed to mode. This
  // avoids cross-chart series bugs under React StrictMode double-invocation.
  // Data painting is handled by the separate effect below (runs on mount too).
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const chart = createChart(container, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: '#8fa6bd', fontSize: 12 },
      grid: { vertLines: { color: 'rgba(38,70,102,0.25)' }, horzLines: { color: 'rgba(38,70,102,0.25)' } },
      rightPriceScale: { borderColor: '#1d3750' },
      timeScale: { borderColor: '#1d3750', timeVisible: true, secondsVisible: false, rightOffset: 4 },
      crosshair: { mode: 0 },
      localization: {
        priceFormatter: (price: number) => new Intl.NumberFormat('id-ID').format(Math.round(price)),
      },
    })
    chartRef.current = chart

    const series = mode === 'candle'
      ? chart.addSeries(CandlestickSeries, {
          upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN,
          wickUpColor: UP, wickDownColor: DOWN,
        })
      : chart.addSeries(AreaSeries, {
          lineColor: LINE, topColor: 'rgba(57,160,255,0.35)', bottomColor: 'rgba(57,160,255,0.02)', lineWidth: 2,
        })
    seriesRef.current = series

    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [mode])

  // Repaint when data changes (chart already exists).
  useEffect(() => {
    const series = seriesRef.current
    const chart = chartRef.current
    if (!series || !chart) return
    paint(series, mode, candles)
    chart.timeScale().fitContent()
  }, [candles, mode])

  return (
    <div className="chart-host">
      <div ref={containerRef} className="chart-canvas" />
      {loading && <div className="chart-overlay">Loading…</div>}
      {!loading && candles.length === 0 && <div className="chart-overlay">No data for this range</div>}
    </div>
  )
}

function paint(
  series: ISeriesApi<'Candlestick'> | ISeriesApi<'Area'>,
  mode: ChartMode,
  candles: Candle[],
) {
  if (candles.length === 0) {
    series.setData([])
    return
  }
  if (mode === 'candle') {
    ;(series as ISeriesApi<'Candlestick'>).setData(
      candles.map((candle) => ({
        time: candle.time as Time, open: candle.open, high: candle.high, low: candle.low, close: candle.close,
      })),
    )
  } else {
    ;(series as ISeriesApi<'Area'>).setData(
      candles.map((candle) => ({ time: candle.time as Time, value: candle.close })),
    )
  }
}
