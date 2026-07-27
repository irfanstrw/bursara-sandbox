import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Bursara Sandbox render error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="boot-screen">
          <div className="brand-mark large"><span /></div>
          <h1>Bursara <strong>Sandbox</strong></h1>
          <p style={{ color: '#ff8b91', maxWidth: 560 }}>Something went wrong while rendering the interface.</p>
          <pre style={{ maxWidth: 640, whiteSpace: 'pre-wrap', color: '#c98286', fontSize: 12, textAlign: 'left', background: '#0a1929', padding: 16, borderRadius: 8, border: '1px solid #25425f' }}>
            {this.state.error.message}
          </pre>
          <button className="primary-button" style={{ maxWidth: 200 }} onClick={() => window.location.reload()}>Reload</button>
        </div>
      )
    }
    return this.props.children
  }
}
