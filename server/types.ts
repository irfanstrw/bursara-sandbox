export type Side = "BUY" | "SELL";
export type OrderType = "MARKET" | "LIMIT" | "TAKE_PROFIT" | "STOP_LOSS" | "TRAILING_STOP";
export type OrderStatus = "OPEN" | "PENDING" | "MATCHED" | "PARTIAL" | "REJECTED" | "CANCELLED";
export type SessionStatus = "PRE_OPEN" | "OPEN" | "BREAK" | "CLOSED";
export type Board = "UTAMA" | "PENGEMBANGAN" | "AKSELERASI" | "EKONOMI BARU";
export type InstrumentStatus = "ACTIVE" | "SUSPEND" | "FCA";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type LiquidityTier = "HIGH" | "MEDIUM" | "LOW";
export type CapCategory = "LARGE" | "MID" | "SMALL";

export interface OrderbookLevel {
  price: number;
  lots: number;
}

export interface Shareholder {
  name: string;
  percent: number;
}

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
  board: Board;
  status: InstrumentStatus;
  reference: number;
  last: number;
  change: number;
  changePercent: number;
  bid: number;
  offer: number;
  volume: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  marketCap: number;
  sharesOutstanding: number;
  liquidityTier: LiquidityTier;
  capCategory: CapCategory;
  msci: boolean;
  dividendPerShare: number;
  per: number;
  pbv: number;
  ara: number;
  arb: number;
  shareholders: Shareholder[];
  userControls: boolean;
  conglomerate?: string;         // conglomerate group name (if any)
  conglomerateCode?: string;     // short group code
  freeFloatPercent: number;      // static registered float %
  freeFloatShares: number;       // static registered float shares
  floatAvailableShares: number;  // float still circulating (not absorbed by user)
  floatAbsorbedPercent: number;  // % of float the user has cornered
  bids: OrderbookLevel[];
  asks: OrderbookLevel[];
}

export interface Order {
  id: string;
  symbol: string;
  side: string;
  type: OrderType;
  lots: number;
  shares: number;
  filledShares: number;
  limitPrice: number;
  triggerPrice?: number;
  trailPercent?: number;
  trailReference?: number;
  status: OrderStatus;
  rejectReason?: string;
  createdAt: string;
  updatedAt: string;
  filledAt?: string;
  fillPrice?: number;
  grossAmount?: number;
  fee?: number;
  netAmount?: number;
}

export type IpoStatus = "UPCOMING" | "BOOKBUILDING" | "ALLOTMENT" | "LISTED";

export interface IpoView {
  symbol: string;
  name: string;
  sector: string;
  board: Board;
  priceLow: number;
  priceHigh: number;
  finalPrice: number;
  sharesOffered: number;
  status: IpoStatus;
  bookOpenDate: string;
  bookCloseDate: string;
  listingDate: string;
  userSubscribedLots: number;
  userAllottedLots: number;
  subscriptionRatio: number; // oversubscription multiple (e.g. 3.2x)
  allotmentPercent: number;  // % of the user's subscription that was allotted
  listingReturn: number;     // % vs offer price once listed
  underwriterName: string;
  underwriterGrade: string;
  prospectusScore: number;
  retailAllotmentPct: number;
  debutOutlook: string;      // qualitative expectation
}

export interface Transaction {
  id: string;
  orderId: string;
  symbol: string;
  side: Side;
  lots: number;
  shares: number;
  price: number;
  grossAmount: number;
  fee: number;
  netAmount: number;
  realizedPnl: number;
  executedAt: string;
}
