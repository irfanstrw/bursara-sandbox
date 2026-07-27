import type { Account, BootstrapPayload, Candle, CareerView, CreateOrderPayload, IpoView, ManagementView, NegotiationView, Session, Timeframe } from './types'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string; message?: string } | null
    throw new Error(body?.error ?? body?.message ?? `Request failed (${response.status})`)
  }

  return response.json() as Promise<T>
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  candles: (symbol: string, timeframe: Timeframe) =>
    request<{ symbol: string; timeframe: Timeframe; candles: Candle[] }>(
      `/api/candles/${encodeURIComponent(symbol)}?timeframe=${timeframe}`,
    ),
  createOrder: (payload: CreateOrderPayload) =>
    request<Account>('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  cancelOrder: (id: string) => request<Account>(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  reset: () => request<BootstrapPayload>('/api/reset', { method: 'POST' }),
  skip: (minutes?: number) =>
    request<{ session: Session; account: Account }>('/api/sim/skip', {
      method: 'POST',
      body: JSON.stringify(minutes ? { minutes } : {}),
    }),
  auto: (running: boolean) =>
    request<{ autoRun: boolean; session: Session }>('/api/sim/auto', {
      method: 'POST',
      body: JSON.stringify({ running }),
    }),
  setCash: (initialCash: number) =>
    request<BootstrapPayload>('/api/config/cash', {
      method: 'POST',
      body: JSON.stringify({ initialCash }),
    }),
  skipDays: (days: number) =>
    request<{ session: Session; account: Account }>('/api/sim/skip', {
      method: 'POST',
      body: JSON.stringify({ days }),
    }),
  subscribeIpo: (symbol: string, lots: number) =>
    request<{ ok: boolean; account: Account; ipos: IpoView[] }>('/api/ipos/subscribe', {
      method: 'POST',
      body: JSON.stringify({ symbol, lots }),
    }),
  management: (symbol: string) => request<ManagementView>(`/api/management/${encodeURIComponent(symbol)}`),
  managementAction: (symbol: string, actionId: string) =>
    request<{ ok: boolean; management: ManagementView; account: Account }>(`/api/management/${encodeURIComponent(symbol)}/action`, {
      method: 'POST',
      body: JSON.stringify({ actionId }),
    }),
  negotiation: (symbol: string) => request<NegotiationView>(`/api/negotiate/${encodeURIComponent(symbol)}`),
  negotiate: (symbol: string, topic: string, offerPremiumPct?: number) =>
    request<{ ok: boolean; view: NegotiationView; account: Account }>(`/api/negotiate/${encodeURIComponent(symbol)}`, {
      method: 'POST',
      body: JSON.stringify({ topic, offerPremiumPct }),
    }),
  career: () => request<CareerView>('/api/career'),
  careerMode: (mode: string) =>
    request<{ ok: boolean; career: CareerView; account: Account }>('/api/career/mode', {
      method: 'POST', body: JSON.stringify({ mode }),
    }),
  careerCert: (certId: string) =>
    request<{ ok: boolean; career: CareerView; account: Account }>('/api/career/cert', {
      method: 'POST', body: JSON.stringify({ certId }),
    }),
  careerMandate: (symbol: string, distributeDay: number, pumpFirst: boolean) =>
    request<{ ok: boolean; career: CareerView; ipos: IpoView[] }>('/api/career/mandate', {
      method: 'POST', body: JSON.stringify({ symbol, distributeDay, pumpFirst }),
    }),
}

export function marketSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}
