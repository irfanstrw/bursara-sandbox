import type { Session } from '../types'

interface HeaderProps {
  session: Session | null
  connected: boolean
  autoRun: boolean
  onToggleAuto: () => void
  onSkip: (minutes?: number) => void
  onSkipWeek: () => void
  onReset: () => void
  resetting: boolean
  skipping: boolean
  ipoCount: number
  onOpenIpo: () => void
  onOpenCareer: () => void
}

const PHASE_CLASS: Record<string, string> = {
  OPEN: 'phase-open',
  PRE_OPEN: 'phase-pre',
  BREAK: 'phase-break',
  CLOSED: 'phase-closed',
}

export function Header({ session, connected, autoRun, onToggleAuto, onSkip, onSkipWeek, onReset, resetting, skipping, ipoCount, onOpenIpo, onOpenCareer }: HeaderProps) {
  const phase = session?.status ?? 'CLOSED'
  return (
    <header className="topbar">
      <div className="brand-block">
        <div className="brand-mark" aria-hidden="true"><span /></div>
        <div>
          <div className="brand-line">
            <h1>Bursara <strong>Sandbox</strong></h1>
            <span className="concept-badge">Unofficial Concept</span>
          </div>
          <p>Simulated IDX-style market <span>•</span> Educational use only</p>
        </div>
      </div>

      <div className="session-tools">
        <div className={`sim-clock ${PHASE_CLASS[phase] ?? ''}`} title={session?.nextEvent ?? ''}>
          <div className="clock-face"><b>{session?.clock ?? '--:--'}</b><small>{session?.date ?? 'WIB'}</small></div>
          <div className="clock-meta"><span className={`status-dot ${connected ? 'online' : ''}`} /><b>{session?.label ?? 'Loading'}</b></div>
        </div>

        <div className="sim-controls">
          <button className="ghost-button" onClick={onToggleAuto} title="Play or pause auto simulation">
            {autoRun ? '⏸ Pause' : '▶ Play'}
          </button>
          <button className="ghost-button" onClick={() => onSkip(30)} disabled={skipping} title="Advance 30 simulated minutes">+30m</button>
          <button className="ghost-button" onClick={() => onSkip()} disabled={skipping} title="Skip to next 09:00 WIB open">+1d</button>
          <button className="ghost-button" onClick={() => onSkipWeek()} disabled={skipping} title="Skip 5 trading days (1 week)">+1w</button>
          <button className="ghost-button ipo" onClick={onOpenIpo} title="Open IPO center">IPO{ipoCount > 0 && <em>{ipoCount}</em>}</button>
          <button className="ghost-button career" onClick={onOpenCareer} title="Open career center">Karier</button>
          <button className="ghost-button danger" onClick={onReset} disabled={resetting}>{resetting ? 'Resetting…' : 'Reset'}</button>
        </div>
      </div>
    </header>
  )
}
