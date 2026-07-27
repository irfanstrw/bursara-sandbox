export type Board = 'UTAMA' | 'PENGEMBANGAN' | 'AKSELERASI' | 'EKONOMI BARU'
export type InstrumentStatus = 'ACTIVE' | 'SUSPEND' | 'FCA'
export type LiquidityTier = 'HIGH' | 'MEDIUM' | 'LOW'
export type CapCategory = 'LARGE' | 'MID' | 'SMALL'

export interface OrderbookLevel {
  price: number
  lots: number
}

export interface Shareholder {
  name: string
  percent: number
}

export interface Stock {
  symbol: string
  name: string
  sector: string
  board: Board
  status: InstrumentStatus
  reference: number
  last: number
  change: number
  changePercent: number
  bid: number
  offer: number
  volume: number
  dayOpen: number
  dayHigh: number
  dayLow: number
  marketCap: number
  sharesOutstanding: number
  liquidityTier: LiquidityTier
  capCategory: CapCategory
  msci: boolean
  dividendPerShare: number
  per: number
  pbv: number
  ara: number
  arb: number
  shareholders: Shareholder[]
  userControls: boolean
  conglomerate?: string
  conglomerateCode?: string
  freeFloatPercent: number
  freeFloatShares: number
  floatAvailableShares: number
  floatAbsorbedPercent: number
  bids: OrderbookLevel[]
  asks: OrderbookLevel[]
}

export interface DividendEntry {
  id: string
  symbol: string
  perShare: number
  shares: number
  amount: number
  paidAt: string
}

export type NewsKind = 'FUNDAMENTAL' | 'SECTOR' | 'SUSPEND' | 'UNSUSPEND' | 'CORP_ACTION' | 'IPO' | 'INSIDER'

export interface NewsItem {
  id: string
  time: number
  symbol?: string
  sector?: string
  kind: NewsKind
  headline: string
  body: string
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL'
  impactPercent: number
}

export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface Holding {
  symbol: string
  lots: number
  availableLots: number
  averagePrice: number
  lastPrice: number
  marketValue: number
  unrealizedPnl: number
  unrealizedPercent: number
}

export type OrderSide = 'BUY' | 'SELL'
export type OrderType = 'MARKET' | 'LIMIT' | 'TAKE_PROFIT' | 'STOP_LOSS' | 'TRAILING_STOP'

export interface Order {
  id: string
  symbol: string
  side: OrderSide
  type: OrderType
  price: number
  triggerPrice?: number
  trailPercent?: number
  lots: number
  matchedLots: number
  status: string
  createdAt: string
  rejectionReason?: string
}

export interface Trade {
  id: string
  symbol: string
  side: OrderSide
  price: number
  lots: number
  fee: number
  executedAt: string
}

export interface AccountProgress {
  firstOrder?: boolean
  limitOrder?: boolean
  riskManaged?: boolean
  diversifiedSectors?: boolean
  reviewedRejectedOrder?: boolean
  [key: string]: boolean | number | string | undefined
}

export interface Account {
  cash: number
  buyingPower: number
  equity: number
  realizedPnl: number
  unrealizedPnl: number
  holdings: Holding[]
  orders: Order[]
  trades: Trade[]
  dividends: DividendEntry[]
  totalDividends: number
  progress: AccountProgress
}

export interface Session {
  status: string
  label: string
  clock: string
  date: string
  simTime: string
  nextEvent: string
}

export interface IndexQuote {
  value: number
  reference: number
  change: number
  changePercent: number
}

export interface SandboxConfig {
  lotSize: number
  buyFeeRate: number
  sellFeeRate: number
  initialCash: number
  minCash: number
  maxCash: number
  timeframes: Timeframe[]
  tradingHours: string
  universeSize: number
  orderbookLevels: number
}

export type IpoStatus = 'UPCOMING' | 'BOOKBUILDING' | 'ALLOTMENT' | 'LISTED'

export interface IpoView {
  symbol: string
  name: string
  sector: string
  board: Board
  priceLow: number
  priceHigh: number
  finalPrice: number
  sharesOffered: number
  status: IpoStatus
  bookOpenDate: string
  bookCloseDate: string
  listingDate: string
  userSubscribedLots: number
  userAllottedLots: number
  subscriptionRatio: number
  allotmentPercent: number
  listingReturn: number
  underwriterName: string
  underwriterGrade: string
  prospectusScore: number
  retailAllotmentPct: number
  debutOutlook: string
}

export type NegotiationTone = 'OWNER' | 'USER' | 'SYSTEM'

export interface NegotiationMessage {
  id: string
  from: NegotiationTone
  text: string
  at: string
}

export interface NegotiationTopic {
  id: string
  label: string
  enabled: boolean
}

export interface NegotiationOfferChoice {
  premiumPct: number
  pricePerShare: number
  totalCost: number
}

export interface NegotiationView {
  symbol: string
  name: string
  ownerName: string
  ownerPercent: number
  rapport: number
  askPremiumPct: number
  dealClosed: boolean
  userPercent: number
  last: number
  askPricePerShare: number
  askTotal: number
  offerChoices: NegotiationOfferChoice[]
  userCash: number
  messages: NegotiationMessage[]
  topics: NegotiationTopic[]
}

export interface CareerCert {
  id: string
  name: string
  cost: number
  minXp: number
  held: boolean
  canTake: boolean
}

export interface CareerMission {
  id: string
  label: string
  desc: string
  xp: number
  done: boolean
  progress: number
}

export interface CareerMetrics {
  realizedPnl: number
  tradeCount: number
  profitableSectors: number
  heldSectors: number
  ipoAllotments: number
  isController: boolean
}

export type CareerMode = 'TRADER' | 'UNDERWRITER'

export interface CareerView {
  mode: CareerMode
  rank: string
  rankTitle: string
  xp: number
  nextRank: {
    title: string
    xpFloor: number
    xpRequired: number
    certRequired: string | null
    certOk: boolean
    missionsRequired: { id: string; label: string; done: boolean }[]
  } | null
  certs: CareerCert[]
  missions: CareerMission[]
  metrics: CareerMetrics
  salaryPerDay: number
  isUnderwriter: boolean
  mandates: string[]
  history: { at: string; text: string }[]
  userCash: number
}

export interface CompanyOps {
  symbol: string
  cashOnHand: number
  revenue: number
  netMargin: number
  machines: number
  employees: number
  capacityUtil: number
  esg: number
  quarter: number
  lastAction: string
}

export interface MgmtAction {
  id: string
  label: string
  desc: string
  cost: number
  category: 'OPERATIONS' | 'CAPITAL' | 'GOVERNANCE'
}

export interface ManagementView {
  controlled: boolean
  symbol: string
  name: string
  sector?: string
  board?: Board
  ownershipPercent?: number
  last?: number
  marketCap?: number
  per?: number
  pbv?: number
  dividendPerShare?: number
  ops?: CompanyOps
  netProfit?: number
  actions?: MgmtAction[]
  userCash?: number
  shareholders?: Shareholder[]
}

export interface BootstrapPayload {
  market: Stock[]
  account: Account
  session: Session
  config: SandboxConfig
  index: IndexQuote
  news: NewsItem[]
  ipos: IpoView[]
}

export type Timeframe = '1D' | '1W' | '1M' | 'YTD' | '1Y' | '3Y' | '5Y'

export interface CreateOrderPayload {
  symbol: string
  side: OrderSide
  type: OrderType
  price?: number
  triggerPrice?: number
  trailPercent?: number
  lots: number
}

export type SocketMessage =
  | { type: 'TICK'; data: Stock[]; index: IndexQuote }
  | { type: 'ACCOUNT'; data: Account }
  | { type: 'SESSION'; data: Session }
  | { type: 'NEWS'; data: NewsItem[] }
  | { type: 'IPOS'; data: IpoView[] }
