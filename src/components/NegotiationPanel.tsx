import { useEffect, useRef, useState } from 'react'
import type { NegotiationView } from '../types'

interface Props {
  view: NegotiationView
  onTopic: (topic: string, offerPremiumPct?: number) => void
  onClose: () => void
  busy: boolean
}

const compact = (value: number) => {
  if (value >= 1e12) return `Rp ${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `Rp ${(value / 1e9).toFixed(1)}M`
  return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`
}
const money = (value: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`

export function NegotiationPanel({ view, onTopic, onClose, busy }: Props) {
  const feedRef = useRef<HTMLDivElement>(null)
  const [offer, setOffer] = useState(20)
  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [view.messages.length])

  const rapportPct = Math.max(0, Math.min(100, (view.rapport + 100) / 2))
  // Derive the founder block share count from the owner's ask, then price the
  // user's live offer against it.
  const blockShares = view.askPricePerShare > 0 ? view.askTotal / view.askPricePerShare : 0
  const liveOfferCost = Math.round(view.last * (1 + offer / 100) * blockShares)

  return (
    <div className="nego-overlay" role="dialog" aria-label="Owner negotiation">
      <div className="nego-modal">
        <div className="nego-header">
          <div>
            <span className="eyebrow">RUANG NEGOSIASI · OWNER'S OFFICE</span>
            <h2>{view.symbol} <small>{view.name}</small></h2>
          </div>
          <button className="ghost-button" onClick={onClose}>← Kembali</button>
        </div>

        <div className="nego-body">
          <div className="nego-chat">
            <div className="nego-feed" ref={feedRef}>
              {view.messages.map((m) => (
                <div key={m.id} className={`nego-msg ${m.from.toLowerCase()}`}>
                  <span className="nego-msg-who">{m.from === 'OWNER' ? view.ownerName : m.from === 'USER' ? 'Anda' : 'Sistem'}</span>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>

            {!view.dealClosed && (
              <div className="nego-offer">
                <div className="nego-offer-head">
                  <span>Tawar harga blok pengendali ({view.ownerPercent}%)</span>
                  <b>Premium {offer >= 0 ? '+' : ''}{offer}% · {compact(liveOfferCost)}</b>
                </div>
                <input
                  type="range" min="-10" max="80" step="5" value={offer}
                  onChange={(e) => setOffer(Number(e.target.value))}
                />
                <div className="nego-offer-quick">
                  {view.offerChoices.map((c) => (
                    <button key={c.premiumPct} className={offer === c.premiumPct ? 'active' : ''} onClick={() => setOffer(c.premiumPct)}>
                      +{c.premiumPct}%
                    </button>
                  ))}
                </div>
                <button className="primary-button buy nego-offer-send" disabled={busy} onClick={() => onTopic('OFFER', offer)}>
                  Ajukan tawaran {money(view.last * (1 + offer / 100))}/saham
                </button>
                <small className="nego-ask">Patokan pemilik saat ini: premium +{view.askPremiumPct}% ({compact(view.askTotal)})</small>
              </div>
            )}

            <div className="nego-topics">
              {view.topics.map((t) => (
                <button key={t.id} className="nego-topic" disabled={busy || !t.enabled} onClick={() => onTopic(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <aside className="nego-side">
            <h3>Status Negosiasi</h3>
            <div className="nego-stat"><small>Pengendali</small><b>{view.ownerName}</b></div>
            <div className="nego-stat"><small>Blok pengendali</small><b>{view.ownerPercent}%</b></div>
            <div className="nego-stat"><small>Kepemilikan Anda</small><b>{view.userPercent}%</b></div>
            <div className="nego-stat"><small>Harga pasar</small><b>{compact(view.last)}</b></div>
            <div className="nego-stat"><small>Ask pemilik</small><b>+{view.askPremiumPct}%</b></div>
            <div className="nego-stat"><small>Nilai ask</small><b>{compact(view.askTotal)}</b></div>
            <div className="nego-stat"><small>Kas Anda</small><b>{compact(view.userCash)}</b></div>
            <div className="nego-rapport">
              <small>Hubungan (rapport)</small>
              <div className="nego-rapport-bar"><i style={{ width: `${rapportPct}%` }} /></div>
              <span>{view.rapport}</span>
            </div>
            {view.dealClosed && <div className="nego-deal">✓ Blok pengendali berhasil diakuisisi. Anda kini pengendali {view.symbol}.</div>}
            <p className="nego-note">Tawar-menawar memakai algoritma: makin tinggi rapport & makin sering nego, patokan pemilik makin lunak. Fiksi untuk edukasi.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}
