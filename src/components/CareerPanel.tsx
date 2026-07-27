import { useState } from 'react'
import type { CareerView, IpoView } from '../types'

interface Props {
  view: CareerView
  ipos: IpoView[]
  onMode: (mode: string) => void
  onCert: (certId: string) => void
  onMandate: (symbol: string, distributeDay: number, pumpFirst: boolean) => void
  onClose: () => void
  busy: boolean
}

const compact = (value: number) => {
  if (value >= 1e12) return `Rp ${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `Rp ${(value / 1e9).toFixed(1)}M`
  if (value >= 1e6) return `Rp ${(value / 1e6).toFixed(0)}jt`
  return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`
}

export function CareerPanel({ view, ipos, onMode, onCert, onMandate, onClose, busy }: Props) {
  const [distributeDay, setDistributeDay] = useState(3)
  const [pumpFirst, setPumpFirst] = useState(false)
  const [mandateSym, setMandateSym] = useState('')

  const isUw = view.mode === 'UNDERWRITER'
  // Segment-based progress so the bar never overflows (fixes "980 / 350").
  const nr = view.nextRank
  const segFloor = nr?.xpFloor ?? 0
  const segSpan = nr ? Math.max(1, nr.xpRequired - segFloor) : 1
  const xpPct = nr ? Math.max(0, Math.min(100, Math.round(((view.xp - segFloor) / segSpan) * 100))) : 100
  const xpToGo = nr ? Math.max(0, nr.xpRequired - view.xp) : 0
  const mandatable = ipos.filter((i) => i.status === 'UPCOMING' || i.status === 'BOOKBUILDING' || i.status === 'ALLOTMENT')
  const m = view.metrics

  return (
    <div className="career-overlay" role="dialog" aria-label="Career center">
      <div className="career-page">
        <div className="career-header">
          <div>
            <span className="eyebrow">JALUR KARIER · BURSARA SEKURITAS</span>
            <h2>{view.rankTitle}</h2>
            <div className="career-sub">
              {isUw ? 'Mode Underwriter' : `${view.xp} XP`}{view.salaryPerDay > 0 ? ` · gaji ${compact(view.salaryPerDay)}/hari` : ' · belum digaji'}
            </div>
          </div>
          <button className="ghost-button" onClick={onClose}>← Kembali ke pasar</button>
        </div>

        {/* Mode toggle: Trader ladder vs standalone Underwriter job. */}
        <div className="career-modes" role="group" aria-label="Career mode">
          <button className={!isUw ? 'active' : ''} disabled={busy} onClick={() => onMode('TRADER')}>
            📈 Trader (buy-side)
            <small>Naik jenjang lewat performa trading</small>
          </button>
          <button className={isUw ? 'active' : ''} disabled={busy} onClick={() => onMode('UNDERWRITER')}>
            🏦 Underwriter (IB)
            <small>Langsung kawal IPO, tanpa grind misi</small>
          </button>
        </div>

        {!isUw && nr && (
          <div className="career-progress">
            <div className="career-progress-top">
              <span>Menuju {nr.title}</span>
              <b>{view.xp} / {nr.xpRequired} XP{xpToGo > 0 ? ` · kurang ${xpToGo}` : ''}</b>
            </div>
            <div className="career-progress-bar"><i style={{ width: `${xpPct}%` }} /></div>
            <div className="career-req-missions">
              {nr.certRequired && <span className={nr.certOk ? 'done' : ''}>{nr.certOk ? '✓' : '○'} Sertifikat {nr.certRequired}</span>}
              {nr.missionsRequired.map((r) => (
                <span key={r.id} className={r.done ? 'done' : ''}>{r.done ? '✓' : '○'} {r.label}</span>
              ))}
            </div>
          </div>
        )}

        <div className="career-metrics">
          <div><small>Realized profit</small><b className={m.realizedPnl >= 0 ? 'gain' : 'loss'}>{compact(m.realizedPnl)}</b></div>
          <div><small>Transaksi</small><b>{m.tradeCount}</b></div>
          <div><small>Sektor cuan</small><b>{m.profitableSectors}</b></div>
          <div><small>Sektor dipegang</small><b>{m.heldSectors}</b></div>
          <div><small>Jatah IPO</small><b>{m.ipoAllotments}</b></div>
          <div><small>Pengendali</small><b>{m.isController ? 'Ya' : '—'}</b></div>
        </div>

        {isUw ? (
          <div className="career-grid">
            <section className="career-col">
              <div className="career-mandate solo">
                <h3>Mandat IPO — pilih deal yang mau dikawal</h3>
                <p className="career-note">Sebagai underwriter Anda memilih IPO untuk dikawal. Dapat jatah saham penjamin di harga penawaran (lock-up ~1 bulan), lalu atur strategi distribusi bareng bos.</p>
                <select value={mandateSym} onChange={(e) => setMandateSym(e.target.value)}>
                  <option value="">— pilih IPO —</option>
                  {mandatable.map((i) => (
                    <option key={i.symbol} value={i.symbol} disabled={view.mandates.includes(i.symbol)}>
                      {i.symbol} · {i.underwriterGrade} · prospektus {i.prospectusScore} · {i.status}{view.mandates.includes(i.symbol) ? ' (dikawal)' : ''}
                    </option>
                  ))}
                </select>
                <label className="career-mandate-row">
                  Distribusi mulai H+{distributeDay}
                  <input type="range" min="0" max="15" step="1" value={distributeDay} onChange={(e) => setDistributeDay(Number(e.target.value))} />
                </label>
                <label className="career-check">
                  <input type="checkbox" checked={pumpFirst} onChange={(e) => setPumpFirst(e.target.checked)} />
                  Goreng dulu (dorong harga) sebelum distribusi
                </label>
                <button className="primary-button buy" disabled={busy || !mandateSym} onClick={() => onMandate(mandateSym, distributeDay, pumpFirst)}>
                  Kawal IPO {mandateSym || '—'}
                </button>
                {view.mandates.length > 0 && <div className="career-mandate-list">Dikawal: {view.mandates.join(', ')}</div>}
              </div>
            </section>
            <section className="career-col">
              <h3>Riwayat</h3>
              <div className="career-history">
                {view.history.map((h, idx) => <p key={idx}>{h.text}</p>)}
              </div>
            </section>
          </div>
        ) : (
          <div className="career-grid">
            <section className="career-col">
              <h3>Misi Performa <small className="career-hint">otomatis terverifikasi dari hasil trading</small></h3>
              <div className="career-missions">
                {view.missions.map((mi) => (
                  <div key={mi.id} className={`career-mission ${mi.done ? 'done' : ''}`}>
                    <div className="career-mission-top">
                      <b>{mi.done ? '✓ ' : ''}{mi.label}</b>
                      <span className="career-mission-xp">+{mi.xp} XP</span>
                    </div>
                    <span className="career-mission-desc">{mi.desc}</span>
                    {!mi.done && (
                      <div className="career-mission-bar"><i style={{ width: `${mi.progress}%` }} /><em>{mi.progress}%</em></div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="career-col">
              <h3>Sertifikasi</h3>
              <div className="career-certs">
                {view.certs.map((c) => (
                  <div key={c.id} className={`career-cert ${c.held ? 'held' : ''}`}>
                    <div className="career-cert-main"><b>{c.name}</b><small>Min {c.minXp} XP · biaya {compact(c.cost)}</small></div>
                    {c.held
                      ? <span className="career-cert-badge">✓ Lulus</span>
                      : <button className="ghost-button" disabled={busy || !c.canTake} onClick={() => onCert(c.id)}>Ikut ujian</button>}
                  </div>
                ))}
              </div>

              <h3>Riwayat</h3>
              <div className="career-history">
                {view.history.map((h, idx) => <p key={idx}>{h.text}</p>)}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
