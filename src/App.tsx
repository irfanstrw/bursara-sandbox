import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, marketSocketUrl } from './api'
import type { Account, BootstrapPayload, Candle, CareerView, CreateOrderPayload, IndexQuote, IpoView, ManagementView, NegotiationView, NewsItem, Session, SocketMessage, Stock, Timeframe } from './types'
import { IpoPanel } from './components/IpoPanel'
import { ManagementPage } from './components/ManagementPage'
import { NegotiationPanel } from './components/NegotiationPanel'
import { CareerPanel } from './components/CareerPanel'
import { Header } from './components/Header'
import { Watchlist } from './components/Watchlist'
import { MarketWorkspace } from './components/MarketWorkspace'
import { IndexWorkspace } from './components/IndexWorkspace'
import { AccountSummary } from './components/AccountSummary'
import { ActivityPanel } from './components/ActivityPanel'
import { IndexBar } from './components/IndexBar'

const DEFAULT_TIMEFRAMES: Timeframe[] = ['1D', '1W', '1M', 'YTD', '1Y', '3Y', '5Y']
const INDEX_SYMBOL = 'IHSG'

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [index, setIndex] = useState<IndexQuote | null>(null)
  const [news, setNews] = useState<NewsItem[]>([])
  const [ipos, setIpos] = useState<IpoView[]>([])
  const [showIpo, setShowIpo] = useState(false)
  const [management, setManagement] = useState<ManagementView | null>(null)
  const [mgmtBusy, setMgmtBusy] = useState<string | null>(null)
  const [negotiation, setNegotiation] = useState<NegotiationView | null>(null)
  const [negoBusy, setNegoBusy] = useState(false)
  const [career, setCareer] = useState<CareerView | null>(null)
  const [careerBusy, setCareerBusy] = useState(false)
  const [selected, setSelected] = useState('')
  const [timeframe, setTimeframe] = useState<Timeframe>('1D')
  const [candles, setCandles] = useState<Candle[]>([])
  const [chartLoading, setChartLoading] = useState(false)
  const [connected, setConnected] = useState(false)
  const [autoRun, setAutoRun] = useState(true)
  const [loadingError, setLoadingError] = useState('')
  const [actionError, setActionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const retryRef = useRef<number | undefined>(undefined)
  const candleReq = useRef(0)

  useEffect(() => {
    let active = true
    let socket: WebSocket | null = null
    api.bootstrap().then((payload) => {
      if (!active) return
      setData(payload)
      setSession(payload.session)
      setIndex(payload.index)
      setNews(payload.news ?? [])
      setIpos(payload.ipos ?? [])
      setSelected(payload.market[0]?.symbol ?? '')
      const connect = () => {
        socket = new WebSocket(marketSocketUrl())
        socket.onopen = () => setConnected(true)
        socket.onmessage = (event) => {
          try {
            const message = JSON.parse(String(event.data)) as SocketMessage
            if (message.type === 'TICK') { setData((current) => current ? { ...current, market: message.data } : current); setIndex(message.index) }
            if (message.type === 'ACCOUNT') setData((current) => current ? { ...current, account: message.data } : current)
            if (message.type === 'SESSION') setSession(message.data)
            if (message.type === 'NEWS') setNews(message.data)
            if (message.type === 'IPOS') setIpos(message.data)
          } catch { setActionError('A live update could not be read.') }
        }
        socket.onclose = () => { setConnected(false); if (active) retryRef.current = window.setTimeout(connect, 2000) }
        socket.onerror = () => socket?.close()
      }
      connect()
    }).catch((error: unknown) => setLoadingError(error instanceof Error ? error.message : 'Could not load the sandbox.'))
    return () => { active = false; window.clearTimeout(retryRef.current); socket?.close() }
  }, [])

  const clock = session?.clock
  const loadCandles = useCallback((symbol: string, frame: Timeframe, showSpinner: boolean) => {
    if (!symbol) return
    const token = ++candleReq.current
    Promise.resolve()
      .then(() => {
        if (showSpinner && token === candleReq.current) setChartLoading(true)
        return api.candles(symbol, frame)
      })
      .then((response) => { if (token === candleReq.current) setCandles(response.candles) })
      .catch(() => { if (token === candleReq.current) setCandles([]) })
      .finally(() => { if (token === candleReq.current && showSpinner) setChartLoading(false) })
  }, [])

  useEffect(() => { loadCandles(selected, timeframe, true) }, [selected, timeframe, loadCandles])
  useEffect(() => {
    if (timeframe === '1D' && selected) loadCandles(selected, timeframe, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock])

  const isIndex = selected === INDEX_SYMBOL
  const stock = useMemo<Stock | undefined>(
    () => (isIndex ? undefined : data?.market.find((item) => item.symbol === selected) ?? data?.market[0]),
    [data?.market, selected, isIndex],
  )

  // Trending: top movers among active stocks.
  const { gainers, losers } = useMemo(() => {
    const active = (data?.market ?? []).filter((item) => item.status !== 'SUSPEND')
    const sorted = [...active].sort((a, b) => b.changePercent - a.changePercent)
    return { gainers: sorted.slice(0, 5), losers: sorted.slice(-5).reverse() }
  }, [data?.market])

  const tradingOpen = session?.status === 'OPEN'
  const timeframes = data?.config.timeframes ?? DEFAULT_TIMEFRAMES

  function applyAccount(account: Account) { setData((current) => current ? { ...current, account } : current) }

  async function placeOrder(payload: CreateOrderPayload) {
    setSubmitting(true); setActionError('')
    try { applyAccount(await api.createOrder(payload)) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Order could not be submitted.') }
    finally { setSubmitting(false) }
  }
  async function cancelOrder(id: string) {
    setCancellingId(id); setActionError('')
    try { applyAccount(await api.cancelOrder(id)) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Order could not be cancelled.') }
    finally { setCancellingId(null) }
  }
  async function skip(minutes?: number) {
    setSkipping(true); setActionError('')
    try {
      const response = await api.skip(minutes)
      setSession(response.session); applyAccount(response.account)
      if (selected) loadCandles(selected, timeframe, false)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not advance the clock.') }
    finally { setSkipping(false) }
  }
  async function skipWeek() {
    setSkipping(true); setActionError('')
    try {
      const response = await api.skipDays(5)
      setSession(response.session); applyAccount(response.account)
      if (selected) loadCandles(selected, timeframe, false)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not advance the clock.') }
    finally { setSkipping(false) }
  }
  async function openManagement(symbol: string) {
    setActionError('')
    try { setManagement(await api.management(symbol)) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not open management.') }
  }
  async function doManagementAction(actionId: string) {
    if (!management) return
    setMgmtBusy(actionId); setActionError('')
    try {
      const res = await api.managementAction(management.symbol, actionId)
      setManagement(res.management); applyAccount(res.account)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Action failed.') }
    finally { setMgmtBusy(null) }
  }
  async function openNegotiation(symbol: string) {
    setActionError('')
    try { setNegotiation(await api.negotiation(symbol)) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not open negotiation.') }
  }
  async function doNegotiate(topic: string, offerPremiumPct?: number) {
    if (!negotiation) return
    if (topic === 'WALK') { setNegotiation(null); return }
    setNegoBusy(true); setActionError('')
    try {
      const res = await api.negotiate(negotiation.symbol, topic, offerPremiumPct)
      setNegotiation(res.view)
      if (res.account) applyAccount(res.account)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Negotiation failed.') }
    finally { setNegoBusy(false) }
  }
  async function openCareer() {
    setActionError('')
    try { setCareer(await api.career()) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not open career center.') }
  }
  async function doCareerMode(mode: string) {
    setCareerBusy(true); setActionError('')
    try { const res = await api.careerMode(mode); setCareer(res.career); applyAccount(res.account) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not switch mode.') }
    finally { setCareerBusy(false) }
  }
  async function doCareerCert(certId: string) {
    setCareerBusy(true); setActionError('')
    try { const res = await api.careerCert(certId); setCareer(res.career); applyAccount(res.account) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Exam failed.') }
    finally { setCareerBusy(false) }
  }
  async function doCareerMandate(symbol: string, distributeDay: number, pumpFirst: boolean) {
    setCareerBusy(true); setActionError('')
    try { const res = await api.careerMandate(symbol, distributeDay, pumpFirst); setCareer(res.career); setIpos(res.ipos) }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Mandate failed.') }
    finally { setCareerBusy(false) }
  }
  async function subscribeIpo(symbol: string, lots: number) {
    setActionError('')
    try {
      const res = await api.subscribeIpo(symbol, lots)
      applyAccount(res.account); setIpos(res.ipos)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not subscribe to IPO.') }
  }
  async function toggleAuto() {
    const next = !autoRun
    setAutoRun(next)
    try { await api.auto(next) } catch { setActionError('Could not change simulation mode.') }
  }
  async function reset() {
    setResetting(true); setActionError('')
    try {
      const payload = await api.reset()
      setData(payload); setSession(payload.session); setIndex(payload.index); setNews(payload.news ?? []); setIpos(payload.ipos ?? [])
      setSelected(payload.market[0]?.symbol ?? '')
      setTimeframe('1D')
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Sandbox could not be reset.') }
    finally { setResetting(false) }
  }
  async function setCash(value: number) {
    setActionError('')
    try {
      const payload = await api.setCash(value)
      setData(payload); setSession(payload.session); setIndex(payload.index); setNews(payload.news ?? [])
      setSelected(payload.market[0]?.symbol ?? '')
      setTimeframe('1D')
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not set starting balance.') }
  }

  if (!data) return (
    <div className="boot-screen">
      <div className="brand-mark large"><span /></div>
      <h1>Bursara <strong>Sandbox</strong></h1>
      {loadingError
        ? <><p>{loadingError}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></>
        : <><div className="loader" /><p>Opening your simulated trading desk…</p></>}
    </div>
  )

  return (
    <div className="app-shell">
      <Header
        session={session} connected={connected} autoRun={autoRun}
        onToggleAuto={toggleAuto} onSkip={skip} onSkipWeek={skipWeek} onReset={reset} resetting={resetting} skipping={skipping}
        ipoCount={ipos.filter((i) => i.status === 'BOOKBUILDING').length} onOpenIpo={() => setShowIpo(true)}
        onOpenCareer={openCareer}
      />
      {showIpo && <IpoPanel ipos={ipos} onSubscribe={subscribeIpo} onClose={() => setShowIpo(false)} />}
      {management?.controlled && <ManagementPage view={management} onAction={doManagementAction} onClose={() => setManagement(null)} busy={mgmtBusy} />}
      {negotiation && <NegotiationPanel view={negotiation} onTopic={doNegotiate} onClose={() => setNegotiation(null)} busy={negoBusy} />}
      {career && <CareerPanel view={career} ipos={ipos} onMode={doCareerMode} onCert={doCareerCert} onMandate={doCareerMandate} onClose={() => setCareer(null)} busy={careerBusy} />}
      {actionError && <div className="toast" role="alert"><span>!</span>{actionError}<button onClick={() => setActionError('')} aria-label="Dismiss">×</button></div>}
      <IndexBar
        index={index} selectedIsIndex={isIndex} onSelectIndex={() => setSelected(INDEX_SYMBOL)}
        gainers={gainers} losers={losers} onSelectStock={setSelected}
      />
      <div className="terminal-grid">
        <Watchlist stocks={data.market} selected={selected} onSelect={setSelected} />
        {isIndex || !stock ? (
          <IndexWorkspace
            indexQuote={index} candles={candles} timeframe={timeframe} timeframes={timeframes}
            onTimeframe={setTimeframe} chartLoading={chartLoading}
          />
        ) : (
          <MarketWorkspace
            stock={stock} account={data.account} candles={candles} timeframe={timeframe} timeframes={timeframes}
            onTimeframe={setTimeframe} chartLoading={chartLoading}
            onSubmit={placeOrder} onManage={openManagement} onNegotiate={openNegotiation} submitting={submitting} tradingOpen={tradingOpen}
            lotSize={data.config.lotSize} buyFeeRate={data.config.buyFeeRate}
          />
        )}
        <AccountSummary
          account={data.account} news={news}
          initialCash={data.config.initialCash} minCash={data.config.minCash} maxCash={data.config.maxCash}
          onSetCash={setCash} onSelectStock={setSelected}
        />
      </div>
      <ActivityPanel account={data.account} market={data.market} selectedStock={stock ?? null} onCancel={cancelOrder} cancellingId={cancellingId} />
      <footer>
        <span>Bursara Sandbox • Unofficial concept • {data.config.universeSize} simulated stocks</span>
        <span>{data.config.tradingHours} • Prices, index and matches are simulated. Not investment advice.</span>
      </footer>
    </div>
  )
}
