import type { ManagementView } from '../types'

interface Props {
  view: ManagementView
  onAction: (actionId: string) => void
  onClose: () => void
  busy: string | null
}

const money = (value: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(value))}`
const compact = (value: number) => {
  if (value >= 1e12) return `Rp ${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `Rp ${(value / 1e9).toFixed(1)}M`
  return money(value)
}
const CAT_LABEL: Record<string, string> = { OPERATIONS: 'Operasional', CAPITAL: 'Aksi Korporasi', GOVERNANCE: 'Tata Kelola' }

export function ManagementPage({ view, onAction, onClose, busy }: Props) {
  const ops = view.ops
  const actions = view.actions ?? []
  const cats: ('OPERATIONS' | 'CAPITAL' | 'GOVERNANCE')[] = ['OPERATIONS', 'CAPITAL', 'GOVERNANCE']

  return (
    <div className="mgmt-overlay" role="dialog" aria-label="Company management">
      <div className="mgmt-page">
        <div className="mgmt-header">
          <div>
            <span className="eyebrow">RUANG PENGENDALI · MANAGEMENT OFFICE</span>
            <h2>{view.symbol} <small>{view.name}</small></h2>
            <div className="mgmt-sub">You own <b>{view.ownershipPercent?.toFixed(2)}%</b> · Pengendali · Kuartal {ops?.quarter ?? 0}</div>
          </div>
          <button className="ghost-button" onClick={onClose}>← Back to market</button>
        </div>

        <div className="mgmt-grid">
          <section className="mgmt-metrics">
            <h3>Kinerja Perusahaan</h3>
            <div className="metric-cards">
              <div><small>Revenue (annual)</small><b>{compact(ops?.revenue ?? 0)}</b></div>
              <div><small>Net margin</small><b>{ops?.netMargin.toFixed(1)}%</b></div>
              <div><small>Net profit</small><b>{compact(view.netProfit ?? 0)}</b></div>
              <div><small>Treasury cash</small><b>{compact(ops?.cashOnHand ?? 0)}</b></div>
              <div><small>Mesin operasional</small><b>{ops?.machines}</b></div>
              <div><small>Karyawan</small><b>{new Intl.NumberFormat('id-ID').format(ops?.employees ?? 0)}</b></div>
              <div><small>Utilisasi kapasitas</small><b>{ops?.capacityUtil}%</b></div>
              <div><small>ESG score</small><b>{ops?.esg}/100</b></div>
              <div><small>PER</small><b>{view.per}x</b></div>
              <div><small>PBV</small><b>{view.pbv}x</b></div>
              <div><small>Harga</small><b>{money(view.last ?? 0)}</b></div>
              <div><small>Market cap</small><b>{compact(view.marketCap ?? 0)}</b></div>
            </div>
            <p className="mgmt-last">Aksi terakhir: {ops?.lastAction}</p>

            <h3>Komposisi Pemegang Saham</h3>
            <div className="mgmt-holders">
              {view.shareholders?.map((h) => (
                <div key={h.name} className="mgmt-holder">
                  <span>{h.name}</span>
                  <span className="mgmt-holder-bar"><i style={{ width: `${Math.min(100, h.percent)}%` }} /></span>
                  <b>{h.percent}%</b>
                </div>
              ))}
            </div>
            <p className="mgmt-note">Negosiasi dengan pengendali lama & aksi M&A akan hadir di update berikutnya. Semua fiksi untuk edukasi.</p>
          </section>

          <section className="mgmt-actions">
            <h3>Keputusan Manajemen</h3>
            <div className="mgmt-cash">Kas pribadi Anda: <b>{compact(view.userCash ?? 0)}</b></div>
            {cats.map((cat) => (
              <div key={cat} className="mgmt-cat">
                <span className="mgmt-cat-title">{CAT_LABEL[cat]}</span>
                {actions.filter((a) => a.category === cat).map((a) => (
                  <button key={a.id} className="mgmt-action" disabled={busy === a.id} onClick={() => onAction(a.id)}>
                    <div className="mgmt-action-main"><b>{a.label}</b><span>{a.desc}</span></div>
                    <span className="mgmt-action-cost">{a.cost > 0 ? compact(a.cost) : 'Gratis'}</span>
                  </button>
                ))}
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}
