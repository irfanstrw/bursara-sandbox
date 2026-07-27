import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'

function showFatal(message: string) {
  const root = document.getElementById('root')
  if (!root) return
  root.innerHTML = `<div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#ffd6d8;font-family:system-ui,sans-serif;text-align:center;padding:24px">
    <h1 style="color:#fff;margin:0">Bursara Sandbox failed to start</h1>
    <pre style="max-width:680px;white-space:pre-wrap;background:#0a1929;border:1px solid #25425f;color:#ff9aa2;padding:16px;border-radius:8px;font-size:12px;text-align:left">${message.replace(/</g, '&lt;')}</pre>
    <button style="background:#2b91ff;color:#fff;border:0;border-radius:8px;padding:10px 18px;font-weight:700;cursor:pointer" onclick="location.reload()">Reload</button>
  </div>`
}

window.addEventListener('error', (event) => {
  showFatal(`${event.message}\n${event.filename ?? ''}:${event.lineno ?? ''}`)
})
window.addEventListener('unhandledrejection', (event) => {
  showFatal(`Unhandled promise rejection:\n${String(event.reason)}`)
})

try {
  const root = document.getElementById('root')
  if (!root) throw new Error('Root element not found')

  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
} catch (error) {
  showFatal(error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error))
}
