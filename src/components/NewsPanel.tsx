import type { NewsItem } from '../types'

interface Props {
  news: NewsItem[]
  onSelect: (symbol: string) => void
}

const time = (sec: number) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(new Date(sec * 1000))

export function NewsPanel({ news, onSelect }: Props) {
  return (
    <section className="panel news-panel">
      <div className="panel-heading"><div><span className="eyebrow">MARKET NEWS</span><h2>Fundamental feed</h2></div><span className="count-chip">fiksi</span></div>
      <div className="news-list">
        {news.length === 0 && <p className="news-empty">No news yet. Skip a few days to see fundamental updates.</p>}
        {news.map((item) => (
          <button
            key={item.id}
            className={`news-item sent-${item.sentiment.toLowerCase()}`}
            onClick={() => item.symbol && onSelect(item.symbol)}
            title={item.body}
          >
            <div className="news-top">
              <span className={`news-tag ${(item.kind === 'SUSPEND' || item.kind === 'UNSUSPEND' || item.kind === 'IPO' || item.kind === 'INSIDER') ? item.kind.toLowerCase() : item.sentiment.toLowerCase()}`}>
                {item.kind === 'IPO' ? '🎯 ' : item.kind === 'INSIDER' ? '📄 ' : ''}{item.symbol ?? item.sector}{item.impactPercent !== 0 ? ` · ${item.impactPercent >= 0 ? '+' : ''}${item.impactPercent}%` : ''}
              </span>
              <span className="news-date">{time(item.time)}</span>
            </div>
            <p className="news-headline">{item.headline}</p>
          </button>
        ))}
      </div>
    </section>
  )
}
