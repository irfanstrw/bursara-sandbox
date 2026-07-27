import { aggregate, buildDailySeries, buildIntraday, weekdaysBetween, type DailySeries } from "./candles.js";
import { fundamentalsFor, generateNews, type Fundamentals, type NewsItem } from "./fundamentals.js";
import { buildIpoSchedule, type IpoDef, type IpoPhase } from "./ipo.js";
import { initialOps, MGMT_ACTIONS, type CompanyOps, type MgmtActionId } from "./management.js";
import { CERTS, initialCareer, MISSIONS, RANKS, rankForXp, rankIndex, salaryForRank, UNDERWRITER_MODE_SALARY, type CareerMetrics, type CareerState } from "./career.js";
import type { Candle, Instrument, IpoView, Order, OrderbookLevel, SessionStatus, Side, Transaction } from "./types.js";
import { conglomerateFor, UNIVERSE, type UniverseEntry } from "./universe.js";

const LOT_SIZE = 100;
const DEFAULT_INITIAL_CASH = 1_000_000_000_000; // Rp 1T default starting balance
const MIN_CASH = 1_000_000;
const MAX_CASH = 1_000_000_000_000;
const DEFAULT_BUY_FEE = 0.0015;
const DEFAULT_SELL_FEE = 0.0025;
const DEFAULT_SEED = 20250308;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

const OPEN_A = 9 * 60;
const CLOSE_A = 12 * 60;
const OPEN_B = 13 * 60 + 30;
const CLOSE_B = 15 * 60;
const PRE_OPEN = 8 * 60 + 45;
const SESSION_MINUTES = (CLOSE_A - OPEN_A) + (CLOSE_B - OPEN_B);
const BUCKET_MINUTES = 5;
const INTRADAY_BUCKETS = Math.ceil(SESSION_MINUTES / BUCKET_MINUTES);
const HISTORY_DAYS = 1300;
const FUTURE_DAYS = 900;
const SIM_START_MS = Date.UTC(2025, 5, 2, 2, 0, 0);
const IHSG_BASE = 7200;
const NEWS_EVERY_DAYS = 3;
const ORDERBOOK_LEVELS = 8;

export interface TickBand { upTo: number | null; tick: number }

const DEFAULT_BANDS: TickBand[] = [
  { upTo: 200, tick: 1 }, { upTo: 500, tick: 2 }, { upTo: 2_000, tick: 5 },
  { upTo: 5_000, tick: 10 }, { upTo: null, tick: 25 },
];

interface Position { shares: number; averageCost: number }

interface InstrumentState extends Instrument {
  fundamentals: Fundamentals;
  series: DailySeries;
  intraday: Candle[];
  intradayDayIndex: number;
  revealed: number;
  divExDay: number; // day-of-year the annual dividend goes ex
  impactPct: number; // transient news/impact offset, decays over time
  prevClose: number; // yesterday's close for ARA/ARB reference
  // Free-float model: shares of the float the user has absorbed by buying.
  // Cornering the float pins price up (can lock ARA for days); releasing it
  // (selling) lets price fall back toward ARB. Anchored so the base path is
  // multiplied by a pressure factor derived from absorbed float.
  absorbedFloatShares: number;
  pinnedPrice: number; // current session price level driven by net user flow
  distributing: boolean; // last user action was a sell (for display only)
  dayNetLots: number; // signed net user lots traded today (+buy / -sell)
  dayTradedShares: number; // gross user shares traded today (daily budget)
  dayTradedDayIndex: number; // series-day the counter belongs to
  araStreak: number; // consecutive ARA days (BEI surveillance)
  arbStreak: number; // consecutive ARB days
  umaFlagged: boolean; // under Unusual Market Activity watch
  suspendUntilDay: number; // day offset the suspension lifts (0 = not suspended)
  ipoListedDay: number;    // day offset the stock listed (-1 = not an IPO)
  ipoMomentumDir: number;  // +1 strong debut, -1 weak debut, 0 neutral
  ipoMomentumDays: number; // remaining trading days of elevated IPO momentum
  npcDailyVolume: number;  // shares NPCs churn today (drives displayed volume)
}

export interface DividendEntry {
  id: string; symbol: string; perShare: number; shares: number; amount: number; paidAt: string;
}

// ---- Owner negotiation (manager game) --------------------------------------
export type NegotiationTone = "OWNER" | "USER" | "SYSTEM";
export interface NegotiationMessage {
  id: string;
  from: NegotiationTone;
  text: string;
  at: string;
}
export type NegotiationTopic = "GREET" | "BUY_BLOCK" | "BACKDOOR" | "BOARD_SEAT" | "OFFER" | "WALK";
interface NegotiationState {
  symbol: string;
  ownerName: string;
  ownerPercent: number;      // founder block % the owner still holds
  rapport: number;           // -100..100 relationship score
  askPremiumPct: number;     // premium over last price the owner is ASKING
  dealClosed: boolean;       // block acquired
  rounds: number;            // how many offers exchanged
  lastOfferPct: number;      // user's last offered premium (-100 = none yet)
  messages: NegotiationMessage[];
}

export type Timeframe = "1D" | "1W" | "1M" | "YTD" | "1Y" | "3Y" | "5Y";

export class TradingEngine {
  private initialCash: number;
  private readonly buyFeeRate: number;
  private readonly sellFeeRate: number;
  private readonly bands: TickBand[];
  private readonly seed: number;
  private readonly startDayMs = this.dayStartOf(SIM_START_MS);
  private cash = DEFAULT_INITIAL_CASH;
  private realizedPnl = 0;
  private orderSequence = 0;
  private transactionSequence = 0;
  private dividendSequence = 0;
  private simTimeMs = SIM_START_MS;
  private lastDayOffset = 0;
  private instruments = new Map<string, InstrumentState>();
  private positions = new Map<string, Position>();
  private orders: Order[] = [];
  private transactions: Transaction[] = [];
  private dividends: DividendEntry[] = [];
  private newsFeed: NewsItem[] = [];
  private newsSchedule = new Map<number, NewsItem>();
  private appliedNews = new Set<number>();
  private paidDividends = new Set<string>();
  private ipos: IpoDef[] = [];
  private ipoPhase = new Map<string, IpoPhase>();
  private ipoSubscribedLots = new Map<string, number>();
  private ipoAllottedLots = new Map<string, number>();
  private ipoSubRatio = new Map<string, number>();
  private ipoListed = new Set<string>();
  private companyOps = new Map<string, CompanyOps>();
  private negotiations = new Map<string, NegotiationState>();
  private career: CareerState = initialCareer();
  private ipoDistributionPlan = new Map<string, { distributeDay: number; pumpFirst: boolean }>();
  // Underwriter lockup: symbol -> { shares locked, day offset the lockup lifts }.
  private underwriterLockup = new Map<string, { shares: number; unlockDay: number }>();

  constructor() {
    this.initialCash = clampCash(readPositiveNumber(process.env.INITIAL_CASH, DEFAULT_INITIAL_CASH));
    this.buyFeeRate = readRate(process.env.BUY_FEE_RATE, DEFAULT_BUY_FEE);
    this.sellFeeRate = readRate(process.env.SELL_FEE_RATE, DEFAULT_SELL_FEE);
    this.seed = Math.trunc(readPositiveNumber(process.env.MARKET_SEED, DEFAULT_SEED));
    this.bands = readBands(process.env.PRICE_TICK_BANDS);
    this.reset();
  }

  setInitialCash(value: number): void {
    this.initialCash = clampCash(value);
    this.reset();
  }

  reset(): void {
    this.cash = this.initialCash;
    this.realizedPnl = 0;
    this.orderSequence = 0;
    this.transactionSequence = 0;
    this.dividendSequence = 0;
    this.simTimeMs = SIM_START_MS;
    this.lastDayOffset = 0;
    this.positions.clear();
    this.orders = [];
    this.transactions = [];
    this.dividends = [];
    this.newsFeed = [];
    this.appliedNews.clear();
    this.paidDividends.clear();
    this.ipos = buildIpoSchedule();
    this.ipoPhase.clear();
    this.ipoSubscribedLots.clear();
    this.ipoAllottedLots.clear();
    this.ipoSubRatio.clear();
    this.ipoListed.clear();
    this.companyOps.clear();
    this.negotiations.clear();
    this.career = initialCareer();
    this.ipoDistributionPlan.clear();
    this.underwriterLockup.clear();
    for (const ipo of this.ipos) this.ipoPhase.set(ipo.symbol, "BOOKBUILDING");
    this.instruments = new Map(UNIVERSE.map((entry) => {
      const series = buildDailySeries(entry.symbol, entry.reference, HISTORY_DAYS, FUTURE_DAYS, this.startDayMs);
      const tick = this.tickFor(entry.reference);
      const fundamentals = fundamentalsFor(entry.symbol, entry.board, entry.reference);
      const state: InstrumentState = {
        symbol: entry.symbol, name: entry.name, sector: entry.sector, board: entry.board,
        status: entry.status, reference: entry.reference, last: entry.reference, change: 0, changePercent: 0,
        bid: Math.max(tick, entry.reference - tick), offer: entry.reference + tick, volume: 0,
        dayOpen: entry.reference, dayHigh: entry.reference, dayLow: entry.reference,
        marketCap: fundamentals.marketCap, sharesOutstanding: fundamentals.sharesOutstanding,
        liquidityTier: fundamentals.liquidityTier,
        capCategory: fundamentals.capCategory, msci: fundamentals.msci,
        dividendPerShare: fundamentals.dividendPerShare, per: fundamentals.per, pbv: fundamentals.pbv,
        ara: 0, arb: 0, shareholders: fundamentals.shareholders, userControls: false,
        freeFloatPercent: fundamentals.freeFloatPercent, freeFloatShares: fundamentals.freeFloatShares,
        floatAvailableShares: fundamentals.freeFloatShares, floatAbsorbedPercent: 0,
        bids: [], asks: [],
        fundamentals, series, intraday: [], intradayDayIndex: -1, revealed: 0,
        divExDay: 40 + (hashCode(entry.symbol) % 260),
        impactPct: 0, prevClose: entry.reference,
        absorbedFloatShares: 0, pinnedPrice: 0, distributing: false,
        dayNetLots: 0, dayTradedShares: 0, dayTradedDayIndex: -1,
        araStreak: 0, arbStreak: 0, umaFlagged: false, suspendUntilDay: 0,
        ipoListedDay: -1, ipoMomentumDir: 0, ipoMomentumDays: 0, npcDailyVolume: 0,
      };
      return [entry.symbol, state];
    }));
    this.buildNewsSchedule();
    this.syncMarket();
  }

  private buildNewsSchedule(): void {
    this.newsSchedule.clear();
    const symbols = [...UNIVERSE].filter((u) => u.status !== "SUSPEND").map((u) => ({ symbol: u.symbol, sector: u.sector }));
    for (let day = NEWS_EVERY_DAYS; day <= FUTURE_DAYS; day += NEWS_EVERY_DAYS) {
      const timeSec = Math.floor((this.startDayMs + day * DAY_MS + OPEN_A * 60_000 - WIB_OFFSET_MS) / 1000);
      this.newsSchedule.set(day, generateNews(day, timeSec, symbols));
    }
  }

  bootstrap(): object {
    return {
      market: this.marketSnapshot(), account: this.accountSnapshot(), session: this.sessionSnapshot(),
      config: this.publicConfig(), index: this.indexSnapshot(), news: this.newsSnapshot(),
      ipos: this.ipoSnapshot(),
    };
  }

  ipoSnapshot(): IpoView[] {
    const offset = this.dayOffset();
    return this.ipos.map((ipo) => {
      let status: IpoView["status"];
      if (offset < ipo.bookOpenDay) status = "UPCOMING";
      else if (offset <= ipo.bookCloseDay) status = "BOOKBUILDING";
      else if (offset < ipo.listingDay) status = "ALLOTMENT";
      else status = "LISTED";
      const listed = this.instruments.get(ipo.symbol);
      const listingReturn = status === "LISTED" && listed && ipo.finalPrice > 0
        ? (listed.last - ipo.finalPrice) / ipo.finalPrice * 100 : 0;
      const subLots = this.ipoSubscribedLots.get(ipo.symbol) ?? 0;
      const allotLots = this.ipoAllottedLots.get(ipo.symbol) ?? 0;
      // Debut outlook from underwriter grade + prospectus quality.
      const q = ipo.prospectusScore + (ipo.underwriter.grade === "TOP" ? 20 : ipo.underwriter.grade === "MID" ? 5 : -15);
      const debutOutlook = q >= 90 ? "Sangat kuat — berpotensi ARA" : q >= 70 ? "Positif" : q >= 50 ? "Netral" : q >= 35 ? "Lemah — risiko turun" : "Sangat lemah — risiko ARB hari pertama";
      return {
        symbol: ipo.symbol, name: ipo.name, sector: ipo.sector, board: ipo.board,
        priceLow: ipo.priceLow, priceHigh: ipo.priceHigh,
        finalPrice: ipo.finalPrice || Math.round((ipo.priceLow + ipo.priceHigh) / 2),
        sharesOffered: ipo.sharesOffered, status,
        bookOpenDate: this.dateForOffset(ipo.bookOpenDay),
        bookCloseDate: this.dateForOffset(ipo.bookCloseDay),
        listingDate: this.dateForOffset(ipo.listingDay),
        userSubscribedLots: subLots,
        userAllottedLots: allotLots,
        subscriptionRatio: Math.round((this.ipoSubRatio.get(ipo.symbol) ?? 0) * 100) / 100,
        allotmentPercent: subLots > 0 ? Math.round((allotLots / subLots) * 1000) / 10 : 0,
        listingReturn: Math.round(listingReturn * 100) / 100,
        underwriterName: `${ipo.underwriter.name} (${ipo.underwriter.code})`,
        underwriterGrade: ipo.underwriter.grade,
        prospectusScore: ipo.prospectusScore,
        retailAllotmentPct: ipo.retailAllotmentPct,
        debutOutlook,
      };
    });
  }

  private dateForOffset(offset: number): string {
    return this.wibDate(this.startDayMsForOffset(offset) + OPEN_A * 60_000 - WIB_OFFSET_MS);
  }

  // Subscribe (place an order for) an IPO during book-building.
  subscribeIpo(symbol: string, lots: number): { ok: boolean; error?: string; account?: object } {
    const ipo = this.ipos.find((i) => i.symbol === symbol.toUpperCase());
    if (!ipo) return { ok: false, error: "Unknown IPO" };
    const offset = this.dayOffset();
    if (offset < ipo.bookOpenDay || offset > ipo.bookCloseDay) return { ok: false, error: "Book-building is not open for this IPO" };
    if (!Number.isSafeInteger(lots) || lots <= 0) return { ok: false, error: "Lots must be a positive integer" };
    const indicativePrice = ipo.finalPrice || ipo.priceHigh;
    const cost = indicativePrice * lots * LOT_SIZE * (1 + this.buyFeeRate);
    const already = (this.ipoSubscribedLots.get(symbol) ?? 0);
    // Funds are reserved at the high end of the range during book-building.
    const account = this.accountSnapshot() as { buyingPower: number };
    if (cost > account.buyingPower + 0.000001) return { ok: false, error: "Insufficient buying power to subscribe at the offer price" };
    this.ipoSubscribedLots.set(symbol, already + lots);
    // Reserve the cash immediately (refunded proportionally if scaled back).
    this.cash -= cost;
    return { ok: true, account: this.accountSnapshot() };
  }

  marketSnapshot(): Instrument[] {
    return [...this.instruments.values()].map((item) => this.publicInstrument(item));
  }

  // ---- Controller / management (manager game) ------------------------------

  private userControlsSymbol(symbol: string): boolean {
    const inst = this.instruments.get(symbol);
    if (!inst) return false;
    const held = this.positions.get(symbol)?.shares ?? 0;
    // Two routes to control:
    //  - Own > 50% of ALL shares (true majority, e.g. after a tender), or
    //  - Corner essentially the entire public free float (>90% of it), which
    //    makes you the dominant market holder / de-facto controller of the
    //    tradable shares. The founder's locked block stays, but you control
    //    the market in the stock.
    if (inst.sharesOutstanding > 0 && held / inst.sharesOutstanding > 0.5) return true;
    return inst.freeFloatShares > 0 && held >= inst.freeFloatShares * 0.9;
  }

  managementView(symbol: string): object | null {
    const sym = symbol.toUpperCase();
    const inst = this.instruments.get(sym);
    if (!inst) return null;
    if (!this.userControlsSymbol(sym)) {
      return { controlled: false, symbol: sym, name: inst.name };
    }
    if (!this.companyOps.has(sym)) this.companyOps.set(sym, initialOps(sym, inst.marketCap));
    const ops = this.companyOps.get(sym)!;
    const held = this.positions.get(sym)?.shares ?? 0;
    return {
      controlled: true,
      symbol: sym, name: inst.name, sector: inst.sector, board: inst.board,
      ownershipPercent: Math.round((held / inst.sharesOutstanding) * 10000) / 100,
      last: inst.last, marketCap: inst.marketCap, per: inst.per, pbv: inst.pbv,
      dividendPerShare: inst.dividendPerShare,
      ops: { ...ops },
      netProfit: Math.round(ops.revenue * ops.netMargin / 100),
      actions: MGMT_ACTIONS.map((a) => ({ ...a })),
      userCash: this.cash,
      shareholders: this.publicInstrument(inst).shareholders,
    };
  }

  applyManagementAction(symbol: string, actionId: string): { ok: boolean; error?: string } {
    const sym = symbol.toUpperCase();
    const inst = this.instruments.get(sym);
    if (!inst) return { ok: false, error: "Unknown symbol" };
    if (!this.userControlsSymbol(sym)) return { ok: false, error: "You must own > 50% to manage this company" };
    if (!this.companyOps.has(sym)) this.companyOps.set(sym, initialOps(sym, inst.marketCap));
    const ops = this.companyOps.get(sym)!;
    const action = MGMT_ACTIONS.find((a) => a.id === actionId as MgmtActionId);
    if (!action) return { ok: false, error: "Unknown action" };

    // Special capital actions.
    if (action.id === "DECLARE_DIVIDEND") {
      const pool = Math.floor(ops.cashOnHand * 0.5);
      if (pool <= 0) return { ok: false, error: "Treasury has no cash to distribute" };
      const perShare = Math.max(1, Math.floor(pool / inst.sharesOutstanding));
      ops.cashOnHand -= perShare * inst.sharesOutstanding;
      const held = this.positions.get(sym)?.shares ?? 0;
      this.cash += perShare * held; // your share of the dividend
      inst.dividendPerShare = perShare;
      ops.lastAction = `Dividen spesial Rp${perShare}/saham`;
      this.pushMgmtNews(sym, `${sym} umumkan dividen spesial Rp${perShare}/saham`, "POSITIVE", 3);
      ops.quarter += 1;
      return { ok: true };
    }
    if (action.id === "ISSUE_BONDS") {
      const raised = Math.round(inst.marketCap * 0.1);
      ops.cashOnHand += raised;
      ops.lastAction = `Terbitkan obligasi Rp${(raised / 1e9).toFixed(0)}M`;
      this.pushMgmtNews(sym, `${sym} terbitkan obligasi korporasi untuk ekspansi`, "NEUTRAL", 0);
      ops.quarter += 1;
      return { ok: true };
    }
    if (action.id === "BUYBACK") {
      if (ops.cashOnHand < action.cost) return { ok: false, error: "Treasury cash insufficient for buyback" };
      ops.cashOnHand -= action.cost;
      inst.pinnedPrice = this.alignToTick(inst.last * 1.03); // supportive bid
      ops.lastAction = "Buyback saham";
      this.pushMgmtNews(sym, `${sym} lakukan buyback, menopang harga`, "POSITIVE", 2);
      ops.quarter += 1;
      return { ok: true };
    }

    // Operational actions: paid from treasury.
    if (ops.cashOnHand < action.cost) return { ok: false, error: "Company treasury cash insufficient" };
    ops.cashOnHand -= action.cost;
    switch (action.id) {
      case "ADD_MACHINE": ops.machines += 1; ops.revenue = Math.round(ops.revenue * 1.04); ops.capacityUtil = Math.max(50, ops.capacityUtil - 3); break;
      case "HIRE": ops.employees += 200; ops.revenue = Math.round(ops.revenue * 1.02); ops.netMargin = Math.max(3, ops.netMargin - 0.5); break;
      case "MARKETING": ops.capacityUtil = Math.min(98, ops.capacityUtil + 8); ops.revenue = Math.round(ops.revenue * 1.03); break;
      case "RND": ops.netMargin = Math.min(45, ops.netMargin + 1.5); break;
      case "EXPAND_PLANT": ops.machines += 5; ops.revenue = Math.round(ops.revenue * 1.15); ops.capacityUtil = Math.max(45, ops.capacityUtil - 8); break;
      case "IMPROVE_ESG": ops.esg = Math.min(100, ops.esg + 10); break;
    }
    ops.lastAction = action.label;
    ops.quarter += 1;
    // Fundamentals feed back into valuation: revenue/margin lift fair PER/PBV
    // and the price drifts toward the improved fundamentals over time.
    this.revalueFromOps(inst, ops);
    return { ok: true };
  }

  private revalueFromOps(inst: InstrumentState, ops: CompanyOps): void {
    const netProfit = ops.revenue * ops.netMargin / 100;
    // Fair value = net profit x a sector PER, per share.
    const fairPer = 8 + ops.esg / 10; // better ESG -> richer multiple
    const fairValue = (netProfit * fairPer) / inst.sharesOutstanding;
    inst.per = Math.round(fairPer * 10) / 10;
    inst.pbv = Math.round(Math.max(0.3, fairValue / (inst.last || 1) * inst.pbv) * 100) / 100;
    // Nudge the pinned/last price a fraction toward fair value (bounded by band).
    const target = this.alignToTick(Math.max(1, (inst.last + fairValue) / 2));
    const band = this.araArbPercent(inst.prevClose);
    const capped = Math.min(this.alignToTick(inst.prevClose * (1 + band / 100)), Math.max(this.alignToTick(inst.prevClose * (1 - band / 100)), target));
    if (this.positions.get(inst.symbol) && (this.positions.get(inst.symbol)!.shares > 0)) {
      inst.pinnedPrice = capped;
    }
  }

  // Insider / significant-shareholder transaction report (like an IDX
  // "laporan transaksi afiliasi/pengendali"). Announces that a major holder
  // bought or sold, which itself nudges sentiment.
  private pushInsiderReport(symbol: string, holder: string, side: "BUY" | "SELL", shares: number, price: number, headline: string): void {
    const value = Math.round(shares * price);
    const sentiment = side === "BUY" ? "POSITIVE" : "NEGATIVE";
    this.newsFeed.unshift({
      id: `NWS-INS-${++this.transactionSequence}`, time: Math.floor(this.simTimeMs / 1000),
      symbol, kind: "INSIDER", sentiment, impactPercent: 0,
      headline,
      body: `Laporan transaksi pemegang saham: ${holder} ${side === "BUY" ? "menambah" : "melepas"} ${(shares / 1e6).toFixed(1)} juta saham ${symbol} (±Rp${(value / 1e9).toFixed(1)} miliar) pada harga Rp${price}. (Laporan fiksi untuk simulasi.)`,
    });
  }

  private pushMgmtNews(symbol: string, headline: string, sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL", impactPct: number): void {
    this.newsFeed.unshift({
      id: `NWS-MG-${++this.transactionSequence}`, time: Math.floor(this.simTimeMs / 1000),
      symbol, kind: "CORP_ACTION", sentiment, impactPercent: impactPct,
      headline, body: `Aksi korporasi oleh pengendali ${symbol}. (Peristiwa fiksi untuk simulasi.)`,
    });
    const inst = this.instruments.get(symbol);
    if (inst && impactPct !== 0) {
      const band = this.araArbPercent(inst.prevClose);
      inst.impactPct = Math.max(-band, Math.min(band, inst.impactPct + impactPct));
    }
  }

  // ---- Owner negotiation ---------------------------------------------------
  // A scripted/algorithmic chat with the founding controller. The user can try
  // to buy the founder's block (a private off-market deal / tender), negotiate
  // a backdoor listing, or ask for a board seat. Outcomes depend on rapport,
  // the premium offered and how much of the float the user already controls.

  private controllerHolder(inst: InstrumentState): { name: string; percent: number } {
    const ctrl = inst.shareholders.find((h) => /pengendali/i.test(h.name))
      ?? inst.shareholders.find((h) => !/free float|masyarakat|publik/i.test(h.name))
      ?? { name: "PT Investama (Pengendali)", percent: 30 };
    return { name: ctrl.name, percent: ctrl.percent };
  }

  private ensureNegotiation(symbol: string): NegotiationState {
    const sym = symbol.toUpperCase();
    let neg = this.negotiations.get(sym);
    if (!neg) {
      const inst = this.instruments.get(sym)!;
      const ctrl = this.controllerHolder(inst);
      // Opening ask premium depends on how prized the company is: big/mid caps
      // and profitable names command a fatter control premium.
      const capT = inst.marketCap / 1_000_000_000_000;
      const baseAsk = capT >= 50 ? 45 : capT >= 10 ? 38 : capT >= 1 ? 30 : 22;
      neg = {
        symbol: sym, ownerName: ctrl.name, ownerPercent: ctrl.percent,
        rapport: 0, askPremiumPct: baseAsk, dealClosed: false, rounds: 0, lastOfferPct: -100,
        messages: [{
          id: `NGM-${sym}-0`, from: "OWNER", at: this.simIso(),
          text: `Halo. Saya wakil dari ${ctrl.name}, pengendali ${sym} (±${ctrl.percent}% saham). Kalau Anda serius mau ambil alih blok kami, ajukan saja harga Anda — kita bisa tawar-menawar. (Simulasi fiksi.)`,
        }],
      };
      this.negotiations.set(sym, neg);
    }
    return neg;
  }

  // Rp value of the founder block at a given premium over the last price.
  private blockValueAt(inst: InstrumentState, ownerPercent: number, premiumPct: number): number {
    const blockShares = Math.round(ownerPercent / 100 * inst.sharesOutstanding);
    return Math.round(inst.last * (1 + premiumPct / 100) * blockShares);
  }

  negotiationView(symbol: string): object | null {
    const sym = symbol.toUpperCase();
    const inst = this.instruments.get(sym);
    if (!inst) return null;
    const neg = this.ensureNegotiation(sym);
    const held = this.positions.get(sym)?.shares ?? 0;
    const userPercent = inst.sharesOutstanding > 0 ? held / inst.sharesOutstanding * 100 : 0;
    // Suggested premium buttons the user can offer (relative to last price).
    const offerChoices = [0, 10, 20, 30, 45, 60].map((p) => ({
      premiumPct: p,
      pricePerShare: this.alignToTick(inst.last * (1 + p / 100)),
      totalCost: this.blockValueAt(inst, neg.ownerPercent, p),
    }));
    return {
      symbol: sym, name: inst.name,
      ownerName: neg.ownerName, ownerPercent: neg.ownerPercent,
      rapport: Math.round(neg.rapport), askPremiumPct: Math.round(neg.askPremiumPct),
      dealClosed: neg.dealClosed,
      userPercent: Math.round(userPercent * 100) / 100,
      last: inst.last,
      askPricePerShare: this.alignToTick(inst.last * (1 + neg.askPremiumPct / 100)),
      askTotal: this.blockValueAt(inst, neg.ownerPercent, neg.askPremiumPct),
      offerChoices,
      userCash: this.cash,
      messages: neg.messages.map((m) => ({ ...m })),
      topics: this.negotiationTopics(neg, userPercent),
    };
  }

  private negotiationTopics(neg: NegotiationState, userPercent: number): { id: NegotiationTopic; label: string; enabled: boolean }[] {
    return [
      { id: "GREET", label: "Basa-basi & bangun hubungan", enabled: !neg.dealClosed },
      { id: "BOARD_SEAT", label: "Minta kursi dewan komisaris", enabled: !neg.dealClosed && userPercent >= 5 },
      { id: "BACKDOOR", label: "Ajukan backdoor listing", enabled: !neg.dealClosed && userPercent >= 20 },
      { id: "WALK", label: "Akhiri pembicaraan", enabled: true },
    ];
  }

  // Advance the negotiation with a topic. For OFFER the user names a premium %
  // (offerPremiumPct); the owner responds algorithmically — accepting,
  // countering, or walking based on rapport, the gap to their ask, and how many
  // rounds have passed. Returns the updated view.
  negotiate(symbol: string, topic: string, offerPremiumPct?: number): { ok: boolean; error?: string; view?: object; account?: object } {
    const sym = symbol.toUpperCase();
    const inst = this.instruments.get(sym);
    if (!inst) return { ok: false, error: "Unknown symbol" };
    const neg = this.ensureNegotiation(sym);
    if (neg.dealClosed && topic !== "WALK" && topic !== "GREET") return { ok: false, error: "Kesepakatan sudah tercapai." };
    const held = this.positions.get(sym)?.shares ?? 0;
    const userPercent = inst.sharesOutstanding > 0 ? held / inst.sharesOutstanding * 100 : 0;
    const now = this.simIso();
    const push = (from: NegotiationTone, text: string) => {
      neg.messages.push({ id: `NGM-${sym}-${neg.messages.length}`, from, at: now, text });
    };
    const t = (topic || "GREET").toUpperCase() as NegotiationTopic;
    const rupiah = (v: number) => v >= 1e12 ? `Rp${(v / 1e12).toFixed(2)}T` : `Rp${(v / 1e9).toFixed(1)}M`;

    if (t === "GREET") {
      push("USER", "Saya tertarik dengan prospek perusahaan Anda. Mari kita bangun kerja sama jangka panjang.");
      neg.rapport = Math.min(100, neg.rapport + 12);
      // Warmer rapport slowly softens the asking premium.
      neg.askPremiumPct = Math.max(10, neg.askPremiumPct - 2.5);
      push("OWNER", neg.rapport > 40
        ? `Senang mendengarnya. Saya makin nyaman melepas blok ke Anda — patokan saya sekarang di premium ±${Math.round(neg.askPremiumPct)}%.`
        : `Baik, saya hargai itikad Anda. Untuk saat ini patokan harga blok kami di premium ±${Math.round(neg.askPremiumPct)}% atas harga pasar.`);
      return { ok: true, view: this.negotiationView(sym)! };
    }

    if (t === "BOARD_SEAT") {
      if (userPercent < 5) { push("OWNER", "Anda perlu memiliki setidaknya 5% saham dulu untuk saya pertimbangkan masuk jajaran komisaris."); return { ok: true, view: this.negotiationView(sym)! }; }
      push("USER", `Dengan kepemilikan ${userPercent.toFixed(1)}%, saya minta satu kursi komisaris.`);
      if (neg.rapport >= 25 || userPercent >= 15) {
        neg.rapport = Math.min(100, neg.rapport + 8);
        neg.askPremiumPct = Math.max(10, neg.askPremiumPct - 3);
        push("OWNER", "Wajar. Saya setuju memberi Anda satu kursi komisaris. Selamat datang di dewan — ini juga menurunkan patokan harga blok kami.");
        this.pushMgmtNews(sym, `${sym}: pemegang saham strategis dapat kursi komisaris`, "POSITIVE", 1.5);
      } else {
        neg.rapport = Math.max(-100, neg.rapport - 3);
        push("OWNER", "Belum saatnya. Tingkatkan dulu kepercayaan dan kepemilikan Anda.");
      }
      return { ok: true, view: this.negotiationView(sym)! };
    }

    if (t === "BACKDOOR") {
      if (userPercent < 20) { push("OWNER", "Backdoor listing perlu komitmen besar. Kuasai minimal 20% saham dulu, baru kita bicara serius."); return { ok: true, view: this.negotiationView(sym)! }; }
      push("USER", "Saya ingin memasukkan aset perusahaan saya ke dalam cangkang ini — backdoor listing.");
      if (neg.rapport >= 40 && userPercent >= 25) {
        neg.rapport = Math.min(100, neg.rapport + 5);
        const band = this.araArbPercent(inst.prevClose);
        inst.impactPct = Math.max(-band, Math.min(band, inst.impactPct + band));
        push("OWNER", "Saya setuju. Aset Anda kita suntikkan; pasar akan menghargai transformasi ini. Mari kita eksekusi.");
        this.pushMgmtNews(sym, `${sym} rencana backdoor listing — injeksi aset baru`, "POSITIVE", band);
      } else {
        neg.rapport = Math.max(-100, neg.rapport - 5);
        push("OWNER", "Terlalu berisiko untuk sekarang. Bangun dulu hubungan dan kuasai lebih banyak saham.");
      }
      return { ok: true, view: this.negotiationView(sym)! };
    }

    if (t === "OFFER") {
      const offer = Math.max(-20, Math.min(200, Number(offerPremiumPct)));
      if (!Number.isFinite(offer)) return { ok: false, error: "Tawaran premium tidak valid" };
      neg.rounds += 1;
      neg.lastOfferPct = offer;
      const blockShares = Math.round(neg.ownerPercent / 100 * inst.sharesOutstanding);
      const cost = Math.round(inst.last * (1 + offer / 100) * blockShares);
      push("USER", `Saya tawarkan premium ${offer >= 0 ? "+" : ""}${offer}% (${rupiah(cost)}) untuk seluruh blok ${neg.ownerPercent}%.`);
      if (this.cash < cost) {
        push("OWNER", `Tawaran ${rupiah(cost)} itu di luar kemampuan dana Anda saat ini. Siapkan dulu likuiditasnya.`);
        return { ok: true, view: this.negotiationView(sym)! };
      }
      // Owner's reservation premium: their ask, softened by rapport and by how
      // many rounds you've haggled (they get more flexible over time).
      const reservation = Math.max(6, neg.askPremiumPct - neg.rapport * 0.15 - neg.rounds * 1.5);
      if (offer + 0.001 >= reservation) {
        // DEAL.
        this.cash -= cost;
        const pos = this.positions.get(sym) ?? { shares: 0, averageCost: 0 };
        const newShares = pos.shares + blockShares;
        pos.averageCost = ((pos.averageCost * pos.shares) + cost) / newShares;
        pos.shares = newShares;
        this.positions.set(sym, pos);
        inst.shareholders = inst.shareholders.filter((hh) => hh.name !== neg.ownerName).map((hh) => ({ ...hh }));
        neg.dealClosed = true; neg.ownerPercent = 0;
        push("OWNER", `Deal! Pada premium ${offer}% (${rupiah(cost)}) blok pengendali resmi jadi milik Anda. Selamat, Pengendali baru ${sym}!`);
        this.pushInsiderReport(sym, neg.ownerName, "SELL", blockShares, inst.last, `${neg.ownerName} lepas seluruh blok pengendali ${sym} ke pemegang saham baru`);
        return { ok: true, view: this.negotiationView(sym)!, account: this.accountSnapshot() };
      }
      // COUNTER: owner meets you partway, lowering their ask toward your offer.
      const counter = Math.max(reservation, (neg.askPremiumPct + offer) / 2);
      neg.askPremiumPct = Math.round(counter);
      neg.rapport = Math.min(100, neg.rapport + 2);
      const gap = reservation - offer;
      push("OWNER", gap > 12
        ? `Masih jauh. Blok pengendali tidak saya lepas semurah itu — patokan saya premium ${Math.round(neg.askPremiumPct)}%. Naikkan tawaran Anda.`
        : `Sedikit lagi. Saya bisa turun ke premium ${Math.round(neg.askPremiumPct)}% — ketemu di tengah, ya?`);
      return { ok: true, view: this.negotiationView(sym)! };
    }

    if (t === "WALK") {
      push("USER", "Terima kasih atas waktunya. Kita lanjutkan lain waktu.");
      push("OWNER", "Sampai jumpa. Pintu saya selalu terbuka.");
      return { ok: true, view: this.negotiationView(sym)! };
    }

    return { ok: false, error: "Unknown topic" };
  }

  // ---- Career mode ---------------------------------------------------------

  private careerLog(text: string): void {
    this.career.history.unshift({ at: this.simIso(), text });
    if (this.career.history.length > 30) this.career.history.length = 30;
  }

  private promoteIfEligible(): void {
    const newRank = rankForXp(this.career.xp, this.career.certs, this.career.missionsDone);
    if (rankIndex(newRank) > rankIndex(this.career.rank)) {
      this.career.rank = newRank;
      this.career.salaryPerDay = salaryForRank(newRank);
      const def = RANKS.find((r) => r.id === newRank)!;
      this.careerLog(`Promosi ke ${def.title}! ${def.perks}`);
    }
  }

  // Live performance metrics used to auto-verify missions.
  private careerMetrics(): CareerMetrics {
    // Realized PnL per sector (only counts sectors with a net gain).
    const sectorPnl = new Map<string, number>();
    for (const t of this.transactions) {
      if (t.side !== "SELL") continue;
      const sec = this.instruments.get(t.symbol)?.sector ?? "?";
      sectorPnl.set(sec, (sectorPnl.get(sec) ?? 0) + t.realizedPnl);
    }
    let profitableSectors = 0;
    for (const v of sectorPnl.values()) if (v > 0) profitableSectors += 1;
    // Sectors currently held.
    const held = new Set<string>();
    for (const [sym, pos] of this.positions) {
      if (pos.shares > 0) held.add(this.instruments.get(sym)?.sector ?? "?");
    }
    const marketValue = [...this.positions].reduce((s, [sym, pos]) => s + pos.shares * (this.instruments.get(sym)?.last ?? 0), 0);
    let isController = false;
    for (const sym of this.instruments.keys()) { if (this.userControlsSymbol(sym)) { isController = true; break; } }
    return {
      realizedPnl: this.realizedPnl,
      tradeCount: this.transactions.length,
      profitableSectors,
      heldSectors: held.size,
      equity: this.cash + marketValue,
      ipoAllotments: [...this.ipoAllottedLots.values()].filter((v) => v > 0).length,
      isController,
    };
  }

  // Auto-complete any missions whose metric threshold is now met. Called after
  // every trade and day-roll so promotions are EARNED by real performance.
  private evaluateMissions(): void {
    const m = this.careerMetrics();
    for (const mission of MISSIONS) {
      if (this.career.missionsDone.includes(mission.id)) continue;
      const [done] = mission.check(m);
      if (done) {
        this.career.missionsDone.push(mission.id);
        this.career.xp += mission.xp;
        this.careerLog(`Misi selesai: ${mission.label} (+${mission.xp} XP).`);
      }
    }
    this.promoteIfEligible();
  }

  careerView(): object {
    const metrics = this.careerMetrics();
    const missions = MISSIONS.map((mi) => {
      const [done, progress] = mi.check(metrics);
      return {
        id: mi.id, label: mi.label, desc: mi.desc, xp: mi.xp,
        done: this.career.missionsDone.includes(mi.id) || done,
        progress: Math.round(progress * 100),
      };
    });
    const certs = CERTS.map((c) => ({
      id: c.id, name: c.name, cost: c.cost, minXp: c.minXp,
      held: this.career.certs.includes(c.id),
      canTake: !this.career.certs.includes(c.id) && this.career.xp >= c.minXp && this.cash >= c.cost,
    }));
    const nextRank = RANKS[rankIndex(this.career.rank) + 1];
    const curRankDef = RANKS.find((r) => r.id === this.career.rank)!;
    // In UNDERWRITER mode the player IS an underwriter regardless of the trader
    // ladder progress.
    const isUnderwriter = this.career.mode === "UNDERWRITER" || rankIndex(this.career.rank) >= rankIndex("UNDERWRITER");
    return {
      mode: this.career.mode,
      rank: this.career.rank,
      rankTitle: this.career.mode === "UNDERWRITER" ? "Underwriter (Investment Banking)" : (curRankDef.title),
      xp: this.career.xp,
      // Progress toward the next rank is measured on the SEGMENT between the
      // current rank's XP floor and the next rank's requirement, so the bar
      // never shows a nonsensical "980 / 350" overflow.
      nextRank: nextRank ? {
        title: nextRank.title,
        xpFloor: curRankDef.xpRequired,
        xpRequired: nextRank.xpRequired,
        certRequired: nextRank.certRequired ?? null,
        certOk: !nextRank.certRequired || this.career.certs.includes(nextRank.certRequired),
        missionsRequired: (nextRank.missionsRequired ?? []).map((id) => ({
          id, label: MISSIONS.find((mm) => mm.id === id)?.label ?? id,
          done: this.career.missionsDone.includes(id),
        })),
      } : null,
      certs, missions,
      metrics: {
        realizedPnl: metrics.realizedPnl, tradeCount: metrics.tradeCount,
        profitableSectors: metrics.profitableSectors, heldSectors: metrics.heldSectors,
        ipoAllotments: metrics.ipoAllotments, isController: metrics.isController,
      },
      salaryPerDay: this.career.salaryPerDay,
      isUnderwriter,
      mandates: [...this.career.mandates],
      history: this.career.history.slice(0, 12),
      userCash: this.cash,
    };
  }

  // Switch career mode. UNDERWRITER is a standalone investment-banking job you
  // can take at any time (no mission grind); TRADER is the buy-side ladder.
  setCareerMode(mode: string): { ok: boolean; error?: string } {
    const next = String(mode).toUpperCase();
    if (next !== "TRADER" && next !== "UNDERWRITER") return { ok: false, error: "Mode tidak dikenal" };
    if (this.career.mode === next) return { ok: true };
    this.career.mode = next as "TRADER" | "UNDERWRITER";
    if (next === "UNDERWRITER") {
      this.career.salaryPerDay = Math.max(this.career.salaryPerDay, UNDERWRITER_MODE_SALARY);
      this.careerLog("Beralih ke mode Underwriter (Investment Banking). Anda kini bisa memilih IPO untuk dikawal.");
    } else {
      this.career.salaryPerDay = salaryForRank(this.career.rank);
      this.careerLog("Kembali ke mode Trader (buy-side). Naik jenjang lewat performa trading.");
    }
    return { ok: true };
  }

  takeCertification(certId: string): { ok: boolean; error?: string } {
    const cert = CERTS.find((c) => c.id === certId);
    if (!cert) return { ok: false, error: "Unknown certification" };
    if (this.career.certs.includes(certId)) return { ok: false, error: "Sertifikasi sudah dimiliki" };
    if (this.career.xp < cert.minXp) return { ok: false, error: `Butuh minimal ${cert.minXp} XP untuk ujian ini` };
    if (this.cash < cert.cost) return { ok: false, error: "Dana tidak cukup untuk biaya ujian" };
    this.cash -= cert.cost;
    // Pass chance improves with surplus XP.
    const surplus = Math.min(0.25, (this.career.xp - cert.minXp) / 1000);
    const pass = mulberry(hashCode(certId) ^ (this.career.xp * 2654435761 + this.orderSequence))() < (cert.passChance + surplus);
    if (!pass) {
      this.careerLog(`Ujian ${cert.name} belum lulus. Coba lagi setelah menambah jam terbang.`);
      return { ok: true }; // fee spent, no cert
    }
    this.career.certs.push(certId);
    this.career.xp += 40;
    this.careerLog(`LULUS ${cert.name}! (+40 XP)`);
    this.promoteIfEligible();
    return { ok: true };
  }

  // Underwriter mandates an IPO: agrees to underwrite the deal and receives an
  // allocation of founder/underwriter shares once it lists. Also picks a
  // distribution strategy discussed "with the boss".
  mandateIpo(symbol: string, distributeDay: number, pumpFirst: boolean): { ok: boolean; error?: string } {
    const isUnderwriter = this.career.mode === "UNDERWRITER" || rankIndex(this.career.rank) >= rankIndex("UNDERWRITER");
    if (!isUnderwriter) return { ok: false, error: "Aktifkan mode Underwriter dulu untuk mengawal IPO" };
    const sym = symbol.toUpperCase();
    const ipo = this.ipos.find((i) => i.symbol === sym);
    if (!ipo) return { ok: false, error: "IPO tidak ditemukan" };
    const offset = this.dayOffset();
    if (offset >= ipo.listingDay) return { ok: false, error: "IPO sudah listing" };
    if (this.career.mandates.includes(sym)) return { ok: false, error: "Anda sudah mengawal IPO ini" };
    this.career.mandates.push(sym);
    const day = Math.max(0, Math.min(20, Math.round(distributeDay)));
    this.ipoDistributionPlan.set(sym, { distributeDay: day, pumpFirst: Boolean(pumpFirst) });
    this.career.xp += 120;
    this.careerLog(`Mengawal IPO ${sym} sebagai underwriter. Strategi: ${pumpFirst ? "goreng dulu lalu" : "langsung"} distribusi H+${day}. (+120 XP)`);
    this.promoteIfEligible();
    return { ok: true };
  }

  private publicInstrument(item: InstrumentState): Instrument {
    const userShares = this.positions.get(item.symbol)?.shares ?? 0;
    const userPercent = item.sharesOutstanding > 0 ? (userShares / item.sharesOutstanding) * 100 : 0;
    const controls = this.userControlsSymbol(item.symbol);
    // The user's stake comes OUT of the free float: buying reduces the public
    // float line and, at >=1%, the user appears as a named holder.
    const shareholders = this.mergeUserShareholder(item.shareholders, userPercent);
    return {
      symbol: item.symbol, name: item.name, sector: item.sector, board: item.board,
      status: item.status, reference: item.reference, last: item.last, change: item.change,
      changePercent: item.changePercent, bid: item.bid, offer: item.offer, volume: item.volume,
      dayOpen: item.dayOpen, dayHigh: item.dayHigh, dayLow: item.dayLow,
      marketCap: item.marketCap, sharesOutstanding: item.sharesOutstanding, liquidityTier: item.liquidityTier,
      capCategory: item.capCategory, msci: item.msci,
      dividendPerShare: item.dividendPerShare, per: item.per, pbv: item.pbv,
      ara: this.araPrice(item.prevClose), arb: this.arbPrice(item.prevClose),
      shareholders, userControls: controls,
      conglomerate: conglomerateFor(item.symbol)?.name,
      conglomerateCode: conglomerateFor(item.symbol)?.code,
      freeFloatPercent: item.freeFloatPercent, freeFloatShares: item.freeFloatShares,
      floatAvailableShares: item.floatAvailableShares, floatAbsorbedPercent: item.floatAbsorbedPercent,
      bids: item.bids, asks: item.asks,
    };
  }

  // Inserts the user ("Anda") into the cap table. The user's stake is taken
  // from the public free-float line (buying absorbs float). The user only
  // appears as a named holder once ownership reaches >= 1%.
  private mergeUserShareholder(base: { name: string; percent: number }[], userPercent: number): { name: string; percent: number }[] {
    const capped = Math.min(100, Math.round(userPercent * 100) / 100);
    // The user's stake is absorbed FIRST from the public float, and if that
    // isn't enough, from the other named holders (they've sold to the user).
    let toAbsorb = capped;
    const adjusted = base.map((h) => ({ ...h }));
    // 1) take from the public float line.
    const floatLine = adjusted.find((h) => /free float|masyarakat|publik/i.test(h.name));
    if (floatLine) {
      const take = Math.min(floatLine.percent, toAbsorb);
      floatLine.percent = Math.round((floatLine.percent - take) * 100) / 100;
      toAbsorb = Math.round((toAbsorb - take) * 100) / 100;
    }
    // 2) if the user owns more than the whole float, pull from other holders
    //    (largest first) — e.g. after buying the controller's block.
    if (toAbsorb > 0) {
      const others = adjusted.filter((h) => h !== floatLine).sort((a, b) => b.percent - a.percent);
      for (const h of others) {
        if (toAbsorb <= 0) break;
        const take = Math.min(h.percent, toAbsorb);
        h.percent = Math.round((h.percent - take) * 100) / 100;
        toAbsorb = Math.round((toAbsorb - take) * 100) / 100;
      }
    }
    const result = adjusted.filter((h) => h.percent >= 0.01);
    if (capped >= 1) {
      result.unshift({ name: `Anda${capped > 50 ? " (Pengendali)" : ""}`, percent: capped });
    }
    // Guarantee the cap table sums to EXACTLY 100%: fold any rounding residual
    // into the public float line (or the last holder).
    const total = result.reduce((s, h) => s + h.percent, 0);
    const residual = Math.round((100 - total) * 100) / 100;
    if (Math.abs(residual) >= 0.01) {
      const balance = result.find((h) => /free float|masyarakat|publik/i.test(h.name)) ?? result[result.length - 1];
      if (balance) balance.percent = Math.round((balance.percent + residual) * 100) / 100;
    }
    return result.filter((h) => h.percent >= 0.01);
  }

  // IDX symmetric auto-reject bands (simplified, common post-2023 rule):
  // <= Rp200: 35%, Rp200-5000: 25%, > Rp5000: 20%.
  private araArbPercent(price: number): number {
    if (price <= 200) return 35;
    if (price <= 5000) return 25;
    return 20;
  }
  private araPrice(prevClose: number): number {
    const raw = this.alignToTick(prevClose * (1 + this.araArbPercent(prevClose) / 100));
    // At very low prices the % band can round back to the current price, which
    // would freeze the stock (can never tick up). Guarantee at least +1 tick
    // of headroom so a big buy can always lift the price.
    const tick = this.tickFor(prevClose);
    return Math.max(raw, this.alignToTick(prevClose + tick));
  }
  private arbPrice(prevClose: number): number {
    const raw = this.alignToTick(prevClose * (1 - this.araArbPercent(prevClose) / 100));
    // Symmetric floor: ARB should sit at least one tick below prevClose (but
    // never below Rp1), so the price isn't frozen at the bottom either.
    const tick = this.tickFor(prevClose);
    return Math.max(1, Math.min(raw, this.alignToTick(prevClose - tick)));
  }

  newsSnapshot(): NewsItem[] {
    return this.newsFeed.slice(0, 30).map((n) => ({ ...n }));
  }

  dividendLog(): DividendEntry[] { return this.dividends.map((d) => ({ ...d })); }

  indexSnapshot(): object {
    const active = [...this.instruments.values()].filter((item) => item.status !== "SUSPEND");
    const avgPercent = active.length ? active.reduce((s, i) => s + i.changePercent, 0) / active.length : 0;
    const value = Math.round((IHSG_BASE * (1 + avgPercent / 100)) * 100) / 100;
    return { value, reference: IHSG_BASE, change: Math.round((value - IHSG_BASE) * 100) / 100, changePercent: Math.round(avgPercent * 100) / 100 };
  }

  indexCandles(timeframe: Timeframe): Candle[] {
    const states = [...this.instruments.values()].filter((item) => item.status !== "SUSPEND");
    if (states.length === 0) return [];
    const anchor = states[0].series.anchorIndex;
    const dayIndex = anchor + this.dayOffset();
    const out: Candle[] = [];
    for (let index = 0; index <= dayIndex; index += 1) {
      let openSum = 0, closeSum = 0, highSum = 0, lowSum = 0, count = 0, time = 0;
      for (const state of states) {
        const c = state.series.candles[index];
        const base = state.series.candles[anchor].close;
        if (!c || !base) continue;
        openSum += c.open / base; closeSum += c.close / base; highSum += c.high / base; lowSum += c.low / base;
        time = c.time; count += 1;
      }
      if (count === 0) continue;
      out.push({
        time, open: r2(IHSG_BASE * openSum / count), close: r2(IHSG_BASE * closeSum / count),
        high: r2(IHSG_BASE * highSum / count), low: r2(IHSG_BASE * lowSum / count), volume: 0,
      });
    }
    return this.sliceDaily(out, timeframe);
  }

  candles(symbol: string, timeframe: Timeframe): Candle[] {
    const state = this.instruments.get(symbol.toUpperCase());
    if (!state) return [];
    if (timeframe === "1D") return state.intraday.slice(0, Math.max(1, state.revealed));
    const anchor = state.series.anchorIndex;
    const upto = anchor + this.dayOffset();
    return this.sliceDaily(state.series.candles.slice(0, upto + 1), timeframe);
  }

  private sliceDaily(daily: Candle[], timeframe: Timeframe): Candle[] {
    if (daily.length === 0) return [];
    if (timeframe === "1W") return daily.slice(-5);
    if (timeframe === "1M") return daily.slice(-22);
    if (timeframe === "1Y") return daily.slice(-252);
    if (timeframe === "3Y") return aggregate(daily.slice(-756), "week");
    if (timeframe === "5Y") return aggregate(daily.slice(-1260), "month");
    const year = new Date(this.simTimeMs).getUTCFullYear();
    const startOfYear = Date.UTC(year, 0, 1) / 1000;
    return daily.filter((candle) => candle.time >= startOfYear);
  }

  accountSnapshot(): object {
    // Only LIMIT buys reserve cash (at their fixed limit). Market orders fill
    // against live cash each day, so they must not pre-lock buying power.
    const reservedCash = this.openBuyOrders()
      .filter((o) => o.type === "LIMIT")
      .reduce((t, o) => t + o.limitPrice * (o.shares - o.filledShares) * (1 + this.buyFeeRate), 0);
    const holdings = [...this.instruments.values()].map((instrument) => {
      const position = this.positions.get(instrument.symbol) ?? { shares: 0, averageCost: 0 };
      const reservedShares = this.reservedSellShares(instrument.symbol);
      const marketValue = position.shares * instrument.last;
      const unrealizedPnl = position.shares * (instrument.last - position.averageCost);
      return {
        symbol: instrument.symbol, lots: position.shares / LOT_SIZE,
        availableLots: (position.shares - reservedShares) / LOT_SIZE,
        averagePrice: position.averageCost, lastPrice: instrument.last, marketValue, unrealizedPnl,
        unrealizedPercent: position.averageCost > 0 ? (instrument.last - position.averageCost) / position.averageCost * 100 : 0,
      };
    }).filter((holding) => holding.lots > 0);
    const marketValue = holdings.reduce((s, h) => s + h.marketValue, 0);
    const unrealizedPnl = holdings.reduce((s, h) => s + h.unrealizedPnl, 0);
    const orders = this.orders.map((o) => ({
      id: o.id, symbol: o.symbol, side: o.side, type: o.type, price: o.limitPrice,
      triggerPrice: o.triggerPrice, trailPercent: o.trailPercent, lots: o.lots,
      matchedLots: o.filledShares / LOT_SIZE, status: o.status,
      createdAt: o.createdAt, rejectionReason: o.rejectReason, fillPrice: o.fillPrice,
    }));
    const trades = this.transactions.map((t) => ({
      id: t.id, symbol: t.symbol, side: t.side, price: t.price, lots: t.lots, fee: t.fee, executedAt: t.executedAt,
    }));
    const sectors = new Set(holdings.map((h) => this.instruments.get(h.symbol)?.sector));
    return {
      cash: this.cash, buyingPower: Math.max(0, this.cash - reservedCash), equity: this.cash + marketValue,
      unrealizedPnl, realizedPnl: this.realizedPnl, holdings, orders, trades,
      dividends: this.dividendLog(), totalDividends: this.dividends.reduce((s, d) => s + d.amount, 0),
      progress: {
        firstOrder: this.orders.length > 0,
        limitOrder: this.orders.some((o) => o.type === "LIMIT"),
        riskManaged: this.orders.some((o) => o.type === "STOP_LOSS" || o.type === "TAKE_PROFIT" || o.type === "TRAILING_STOP"),
        diversifiedSectors: sectors.size >= 3,
        reviewedRejectedOrder: this.orders.some((o) => o.status === "REJECTED"),
      },
    };
  }

  submit(input: Record<string, unknown> | null): { accepted: boolean; account: object } {
    this.syncMarket();
    const now = this.simIso();
    const rawType = typeof input?.type === "string" ? input.type.trim().toUpperCase() : "LIMIT";
    const type = (["MARKET", "LIMIT", "TAKE_PROFIT", "STOP_LOSS", "TRAILING_STOP"].includes(rawType) ? rawType : "LIMIT") as Order["type"];
    const symbol = typeof input?.symbol === "string" ? input.symbol.trim().toUpperCase() : "";
    const side = typeof input?.side === "string" ? input.side.trim().toUpperCase() : "";
    const instrument = this.instruments.get(symbol);
    // Market orders sweep the book up to the ARA (buy) / down to the ARB (sell)
    // band, so a big market order can walk multiple levels and hit the limit.
    const marketPrice = instrument
      ? (side === "SELL" ? this.arbPrice(instrument.prevClose) : this.araPrice(instrument.prevClose))
      : undefined;
    const order: Order = {
      id: `ORD-${String(++this.orderSequence).padStart(6, "0")}`,
      symbol, side, type,
      lots: typeof input?.lots === "number" ? input.lots : Number.NaN, shares: 0,
      limitPrice: type === "MARKET" ? (marketPrice ?? Number.NaN)
        : type === "LIMIT" ? (typeof input?.price === "number" ? input.price : Number.NaN)
        : (marketPrice ?? Number.NaN),
      triggerPrice: typeof input?.triggerPrice === "number" ? input.triggerPrice : undefined,
      trailPercent: typeof input?.trailPercent === "number" ? input.trailPercent : undefined,
      filledShares: 0,
      status: "OPEN", createdAt: now, updatedAt: now,
    };
    order.shares = Number.isSafeInteger(order.lots) && order.lots > 0 ? order.lots * LOT_SIZE : 0;
    if (type === "TRAILING_STOP" && instrument) order.trailReference = instrument.last;

    const reason = this.validate(order);
    if (reason) {
      order.status = "REJECTED"; order.rejectReason = reason;
      this.orders.unshift(order);
      return { accepted: false, account: this.accountSnapshot() };
    }
    order.status = (type === "TAKE_PROFIT" || type === "STOP_LOSS" || type === "TRAILING_STOP") ? "PENDING" : "OPEN";
    this.orders.unshift(order);
    if (order.status === "OPEN") this.tryFill(order);
    this.evaluateMissions();
    return { accepted: true, account: this.accountSnapshot() };
  }

  cancel(id: string): { status: number; body: object } {
    const order = this.orders.find((o) => o.id === id);
    if (!order) return { status: 404, body: { error: "Order not found" } };
    if (order.status !== "OPEN" && order.status !== "PENDING" && order.status !== "PARTIAL") return { status: 409, body: { error: "Only working orders can be cancelled" } };
    // Fills already booked into the position stay; the unfilled remainder is
    // cancelled so the order stops working.
    order.status = "CANCELLED";
    order.updatedAt = this.simIso();
    return { status: 200, body: this.accountSnapshot() };
  }

  advance(minutes: number): void {
    const steps = Math.max(1, Math.round(minutes / BUCKET_MINUTES));
    for (let index = 0; index < steps; index += 1) {
      this.simTimeMs += BUCKET_MINUTES * 60_000;
      this.syncMarket();
      this.processTriggers();
      this.workOpenOrders();
    }
  }

  skipToNextOpen(): void {
    this.skipDays(1);
  }

  // Skip forward N trading days, landing on 09:00 WIB open.
  skipDays(days: number): void {
    const target = Math.max(1, Math.min(60, Math.round(days)));
    for (let d = 0; d < target; d += 1) {
      const currentDay = this.dayStartOf(this.simTimeMs);
      let guard = 0;
      do { this.simTimeMs += 30 * 60_000; guard += 1; }
      while (guard < 4000 && !(this.dayStartOf(this.simTimeMs) > currentDay && this.phaseAt(this.simTimeMs) === "OPEN"));
      const day = this.dayStartOf(this.simTimeMs);
      this.simTimeMs = day + OPEN_A * 60_000 - WIB_OFFSET_MS;
      this.syncMarket();
      this.processTriggers();
      // Each new day, working (OPEN/PARTIAL) orders keep getting filled as the
      // daily float budget refreshes — accumulation/distribution takes days.
      this.workOpenOrders();
    }
    this.evaluateMissions();
  }

  // Retry all working orders (OPEN and PARTIAL) against current liquidity.
  private workOpenOrders(): void {
    for (const order of [...this.orders].reverse()) {
      if (order.status !== "OPEN" && order.status !== "PARTIAL") continue;
      const inst = this.instruments.get(order.symbol);
      // Resting MARKET orders chase the market: re-target today's ARA/ARB so a
      // multi-day market order keeps accumulating/distributing across sessions.
      if (inst && order.type === "MARKET") {
        order.limitPrice = order.side === "SELL" ? this.arbPrice(inst.prevClose) : this.araPrice(inst.prevClose);
      }
      this.tryFill(order);
    }
  }



  private dayOffset(): number {
    return weekdaysBetween(this.startDayMs, this.dayStartOf(this.simTimeMs));
  }

  private syncMarket(): void {
    const dayIndexOffset = this.dayOffset();
    const phase = this.phaseAt(this.simTimeMs);
    const tradingMinutes = this.tradingMinutes(this.simTimeMs);
    const bucketIndex = Math.min(INTRADAY_BUCKETS, Math.max(0, Math.ceil(tradingMinutes / BUCKET_MINUTES)));

    if (dayIndexOffset !== this.lastDayOffset) {
      this.processDayChange(this.lastDayOffset, dayIndexOffset);
      this.lastDayOffset = dayIndexOffset;
    }

    for (const state of this.instruments.values()) {
      if (state.status === "SUSPEND") {
        // Lift a BEI cooling-down suspension once its window has elapsed.
        if (state.suspendUntilDay > 0 && dayIndexOffset >= state.suspendUntilDay) {
          state.suspendUntilDay = 0; state.status = "ACTIVE"; state.umaFlagged = false;
          state.araStreak = 0; state.arbStreak = 0;
          this.newsFeed.unshift({ id: `NWS-BEI-U${dayIndexOffset}-${state.symbol}`, time: Math.floor(this.simTimeMs / 1000), symbol: state.symbol, kind: "UNSUSPEND", sentiment: "NEUTRAL", impactPercent: 0, headline: `Suspensi ${state.symbol} dibuka kembali oleh BEI`, body: `Perdagangan ${state.symbol} kembali normal setelah evaluasi Bursa. (Fiksi.)` });
          // fall through and resume normal processing this session.
        } else {
          state.bid = 0; state.offer = 0; state.change = 0; state.changePercent = 0; state.bids = []; state.asks = [];
          continue;
        }
      }
      const seriesIndex = state.series.anchorIndex + dayIndexOffset;
      const dayCandle = state.series.candles[Math.min(seriesIndex, state.series.candles.length - 1)];
      const prevCandle = state.series.candles[Math.max(0, Math.min(seriesIndex, state.series.candles.length - 1) - 1)];

      if (state.intradayDayIndex !== seriesIndex) {
        // New day. Reference = yesterday's actual close (pinned level if the
        // user moved it, else the natural path close).
        const carriedClose = state.pinnedPrice > 0 ? state.pinnedPrice : prevCandle.close;
        state.reference = carriedClose;
        state.prevClose = carriedClose;
        // Natural daily drift from the deterministic series (day-to-day return).
        const natReturn = prevCandle.close > 0 ? (dayCandle.close - prevCandle.close) / prevCandle.close : 0;
        // A held/controlled stock drifts LESS the more of the float the user has
        // absorbed: the stock goes "dry". Holding the whole float means almost
        // nobody else can sell into it, so it barely falls (price supported).
        const heldNow = this.positions.get(state.symbol)?.shares ?? 0;
        const hasWorkingOrder = this.orders.some((o) => o.symbol === state.symbol && (o.status === "OPEN" || o.status === "PARTIAL"));
        const controlled = state.pinnedPrice > 0 && (heldNow > 0 || hasWorkingOrder);
        if (controlled) {
          // Fraction of the free float the user holds (0..1). The remaining
          // "wet" float is all that can push the price around.
          const cornered = state.freeFloatShares > 0 ? Math.min(1, heldNow / state.freeFloatShares) : 0;
          const wet = Math.max(0, 1 - cornered);
          // Dampen drift by how dry the stock is; also lift the floor: a very
          // dry stock can't be dumped by others, so downside is heavily capped.
          const damped = natReturn * wet;
          const drifted = this.alignToTick(Math.max(1, carriedClose * (1 + damped)));
          // Downside limited by dryness: fully cornered ⇒ can't fall.
          const floor = this.alignToTick(carriedClose * (1 - (this.araArbPercent(carriedClose) / 100) * wet));
          state.pinnedPrice = Math.min(this.araPrice(carriedClose), Math.max(floor, drifted));
          state.dayOpen = carriedClose;
        } else {
          state.pinnedPrice = 0;
          state.dayOpen = dayCandle.open;
        }
        const dayClose = controlled ? state.pinnedPrice : dayCandle.close;
        const dayStartUtc = this.dayStartOf(this.simTimeMs) + OPEN_A * 60_000 - WIB_OFFSET_MS;
        state.intraday = buildIntraday(state.symbol, seriesIndex, dayStartUtc, state.dayOpen, dayClose, INTRADAY_BUCKETS, BUCKET_MINUTES);
        state.intradayDayIndex = seriesIndex;
        state.revealed = 0; state.dayHigh = state.dayOpen; state.dayLow = state.dayOpen; state.volume = 0;
        // Reset the daily budget and net-flow counters for the new session.
        state.dayTradedShares = 0; state.dayNetLots = 0; state.dayTradedDayIndex = seriesIndex;
        state.impactPct *= 0.5;
        if (Math.abs(state.impactPct) < 0.05) state.impactPct = 0;

        // ---- Fresh-listing IPO momentum ----
        // For ~1 month after listing the stock trades like an IPO, not a normal
        // stock: strong deals chain ARA-ish gains, weak deals bleed toward ARB.
        // Applies whether or not the user holds it (a fresh IPO's own momentum
        // dominates), unless the user has fully cornered the float and pinned it.
        const fullyCornered = state.freeFloatShares > 0 && heldNow >= state.freeFloatShares * 0.9;
        if (state.ipoMomentumDays > 0 && state.ipoMomentumDir !== 0 && !fullyCornered) {
          state.ipoMomentumDays -= 1;
          const bandM = this.araArbPercent(carriedClose);
          const rngM = mulberry(hashCode(state.symbol) ^ (seriesIndex * 2654435761));
          // Momentum fades over the window: the first ~10 sessions lock the
          // band hard (ARA/ARB berjilid), then it eases into normal trading.
          const freshness = Math.min(1, state.ipoMomentumDays / 12);
          const lockChance = 0.55 + freshness * 0.35; // up to ~0.9 early on
          const r = rngM();
          let move: number;
          if (state.ipoMomentumDir > 0) {
            move = r < lockChance ? bandM : r < lockChance + 0.25 ? bandM * 0.5 : -bandM * 0.2;
          } else {
            move = r < lockChance ? -bandM : r < lockChance + 0.25 ? -bandM * 0.5 : bandM * 0.2;
          }
          move = Math.max(-bandM, Math.min(bandM, move));
          state.impactPct = move;
          // Drive the momentum through the PIN engine so it survives even after
          // the user has bought some shares (which would otherwise switch the
          // stock to the flat controlled-drift path and kill the momentum).
          const momentumClose = this.alignToTick(Math.max(1, carriedClose * (1 + move / 100)));
          state.pinnedPrice = momentumClose;
          state.dayOpen = carriedClose;
          state.impactPct = 0; // already baked into the pin
        }

        // ---- BEI surveillance ----
        // Track yesterday's close vs the day before to detect ARA/ARB streaks.
        const yClose = prevCandle.close;
        const y2Close = state.series.candles[Math.max(0, Math.min(seriesIndex, state.series.candles.length - 1) - 2)]?.close ?? yClose;
        const yMove = y2Close > 0 ? (yClose - y2Close) / y2Close * 100 : 0;
        const yBand = this.araArbPercent(y2Close);
        if (yMove >= yBand - 0.5) { state.araStreak += 1; state.arbStreak = 0; }
        else if (yMove <= -(yBand - 0.5)) { state.arbStreak += 1; state.araStreak = 0; }
        else { state.araStreak = 0; state.arbStreak = 0; }
        const streak = Math.max(state.araStreak, state.arbStreak);
        // (Suspension lift is handled at the top of the loop so a SUSPEND stock
        // resumes trading the moment its cooling-down window elapses.)
        // UMA at 3 consecutive limit days.
        if (!state.umaFlagged && streak >= 3 && state.status === "ACTIVE") {
          state.umaFlagged = true;
          this.newsFeed.unshift({ id: `NWS-BEI-W${seriesIndex}-${state.symbol}`, time: Math.floor(this.simTimeMs / 1000), symbol: state.symbol, kind: "SUSPEND", sentiment: "NEGATIVE", impactPercent: 0, headline: `BEI: ${state.symbol} masuk pengawasan UMA`, body: `Bursa menerbitkan pengumuman Unusual Market Activity atas ${state.symbol} karena pergerakan harga di luar kebiasaan. (Fiksi.)` });
        }
        // Suspend at 5 consecutive limit days.
        if (streak >= 5 && state.status === "ACTIVE") {
          state.status = "SUSPEND"; state.suspendUntilDay = dayIndexOffset + 3;
          this.newsFeed.unshift({ id: `NWS-BEI-S${seriesIndex}-${state.symbol}`, time: Math.floor(this.simTimeMs / 1000), symbol: state.symbol, kind: "SUSPEND", sentiment: "NEGATIVE", impactPercent: 0, headline: `BEI suspend ${state.symbol} (${streak} hari ${state.araStreak >= 5 ? "ARA" : "ARB"} beruntun)`, body: `Bursa menghentikan sementara perdagangan ${state.symbol} untuk cooling-down. (Fiksi.)` });
        }
      }

      const reveal = phase === "PRE_OPEN" ? 0 : phase === "CLOSED" && tradingMinutes >= SESSION_MINUTES ? INTRADAY_BUCKETS : bucketIndex;
      if (reveal > state.revealed) {
        // NPC turnover contributes volume proportionally as the session reveals,
        // so liquid names show a fat tape and thin names a sparse one.
        const npcPerBucket = state.npcDailyVolume / INTRADAY_BUCKETS;
        for (let index = state.revealed; index < reveal; index += 1) {
          const candle = state.intraday[Math.min(index, state.intraday.length - 1)];
          state.dayHigh = Math.max(state.dayHigh, candle.high);
          state.dayLow = Math.min(state.dayLow, candle.low);
          state.volume += candle.volume + Math.round(npcPerBucket);
        }
        state.revealed = reveal;
      }
      // Base price: pinned level (user moved/holds it) drifting with the market,
      // else the natural intraday path plus any transient news impact.
      let current: number;
      if (state.pinnedPrice > 0) {
        current = state.pinnedPrice;
      } else {
        const base = state.revealed > 0 ? state.intraday[Math.min(state.revealed - 1, state.intraday.length - 1)].close : state.dayOpen;
        current = this.alignToTick(Math.max(1, base * (1 + state.impactPct / 100)));
      }
      current = Math.min(this.araPrice(state.prevClose), Math.max(this.arbPrice(state.prevClose), current));
      state.last = current;
      state.change = current - state.reference;
      state.changePercent = state.reference > 0 ? state.change / state.reference * 100 : 0;

      if (state.pinnedPrice > 0) {
        // User flow moved the price today. Reshape the revealed intraday into a
        // clean move from the day's open (carried prev close) to the pinned
        // level: the FIRST revealed candle carries the open→pin move, the rest
        // sit flat at the pin. That renders a proper ARA/ARB lock (a flat line
        // at the ceiling/floor) instead of a spurious body from the bottom.
        const openPx = state.dayOpen;
        for (let index = 0; index < Math.max(1, state.revealed); index += 1) {
          const c = state.intraday[Math.min(index, state.intraday.length - 1)];
          if (index === 0) {
            c.open = openPx;
            c.close = current;
            c.high = Math.max(openPx, current);
            c.low = Math.min(openPx, current);
          } else {
            c.open = current; c.close = current; c.high = current; c.low = current;
          }
        }
        state.dayHigh = Math.max(openPx, current);
        state.dayLow = Math.min(openPx, current);
        // Today's daily candle: open at carried close, close at the pin.
        const todayCandle = state.series.candles[Math.min(state.series.anchorIndex + dayIndexOffset, state.series.candles.length - 1)];
        if (todayCandle) {
          todayCandle.open = openPx;
          todayCandle.close = current;
          todayCandle.high = Math.max(openPx, current);
          todayCandle.low = Math.min(openPx, current);
        }
      } else if (state.revealed > 0) {
        // Natural path: latest revealed candle tracks the live price.
        const lastCandle = state.intraday[Math.min(state.revealed - 1, state.intraday.length - 1)];
        lastCandle.close = current;
        lastCandle.high = Math.max(lastCandle.high, current);
        lastCandle.low = Math.min(lastCandle.low, current);
        state.dayHigh = Math.max(state.dayHigh, current);
        state.dayLow = Math.min(state.dayLow, current);
        const todayCandle = state.series.candles[Math.min(state.series.anchorIndex + dayIndexOffset, state.series.candles.length - 1)];
        if (todayCandle) {
          todayCandle.close = current;
          todayCandle.high = Math.max(todayCandle.high, current);
          todayCandle.low = Math.min(todayCandle.low, current);
        }
      }
      // Dynamic market cap = shares outstanding x current price.
      state.marketCap = Math.round(state.sharesOutstanding * current);
      // Refresh float availability from the user's position.
      const held = this.positions.get(state.symbol)?.shares ?? 0;
      state.absorbedFloatShares = Math.min(held, state.freeFloatShares);
      state.floatAvailableShares = Math.max(0, state.freeFloatShares - state.absorbedFloatShares);
      state.floatAbsorbedPercent = state.freeFloatShares > 0 ? state.absorbedFloatShares / state.freeFloatShares * 100 : 0;
      this.buildOrderbook(state);
    }
  }

  // Orderbook depth scales with market cap & liquidity: thick, deep books for
  // large liquid caps; thin, shallow books for small "gorengan" stocks.
  // When the price is locked at ARA the offer (ask) side empties out — everyone
  // wants to buy, nobody sells — and bids pile up at the ceiling. The mirror
  // happens at ARB (bid side empties, sellers queue at the floor).
  private buildOrderbook(state: InstrumentState): void {
    const tick = this.tickFor(state.last);
    const capLots = Math.round(Math.sqrt(state.marketCap / 1_000_000_000) * 30);
    const tierMul = state.liquidityTier === "HIGH" ? 1 : state.liquidityTier === "MEDIUM" ? 0.4 : 0.12;
    const baseLots = Math.max(3, Math.round(capLots * tierMul));
    const rng = mulberry(hashCode(state.symbol) ^ (state.revealed * 2654435761));
    const ara = this.araPrice(state.prevClose);
    const arb = this.arbPrice(state.prevClose);
    const lockedAra = state.last >= ara;
    const lockedArb = state.last <= arb;

    const bids: OrderbookLevel[] = [];
    const asks: OrderbookLevel[] = [];
    for (let level = 1; level <= ORDERBOOK_LEVELS; level += 1) {
      const bidPrice = Math.max(tick, this.alignToTick(state.last - tick * level));
      const askPrice = this.alignToTick(state.last + tick * level);
      const decay = 1 + level * 0.28;
      const jitter = 0.55 + rng() * 0.9;
      // Asks only exist below/at ARA; bids only exist above/at ARB.
      if (!lockedAra && askPrice <= ara) asks.push({ price: askPrice, lots: Math.max(1, Math.round(baseLots / decay * jitter)) });
      if (!lockedArb && bidPrice >= arb) bids.push({ price: bidPrice, lots: Math.max(1, Math.round(baseLots / decay * jitter)) });
    }

    if (lockedAra) {
      // Heavy unfilled buy demand queues at the ARA price; no offers.
      const queue = Math.max(baseLots * 6, 500);
      bids.unshift({ price: ara, lots: queue });
      state.bid = ara; state.offer = 0;
    } else {
      state.bid = bids[0]?.price ?? Math.max(tick, this.alignToTick(state.last - tick));
      state.offer = asks[0]?.price ?? this.alignToTick(state.last + tick);
    }
    if (lockedArb) {
      // Heavy unfilled sell pressure queues at the ARB price; no bids.
      const queue = Math.max(baseLots * 6, 500);
      asks.unshift({ price: arb, lots: queue });
      state.offer = arb; state.bid = 0;
      bids.length = 0;
    }
    if (lockedAra) asks.length = 0;

    state.bids = bids; state.asks = asks;
  }

  private processDayChange(prevOffset: number, newOffset: number): void {
    // Reveal any scheduled news up to the new day and apply its price impact.
    for (let day = prevOffset + 1; day <= newOffset; day += 1) {
      const item = this.newsSchedule.get(day);
      if (item && !this.appliedNews.has(day)) {
        this.appliedNews.add(day);
        this.newsFeed.unshift(item);
        this.applyNewsImpact(item);
      }
    }
    // Institutional / controller activity: major holders (founders, pension
    // funds, index funds) accumulate or distribute on their own agenda, moving
    // price and float even on stocks the user isn't touching. Runs once per new
    // day crossed.
    for (let day = prevOffset + 1; day <= newOffset; day += 1) {
      this.simulateInstitutionalFlow(day);
    }
    // Pay career salary for each trading day crossed.
    if (this.career.salaryPerDay > 0) {
      this.cash += this.career.salaryPerDay * (newOffset - prevOffset);
    }
    // Release any underwriter lock-ups whose window has elapsed.
    for (const [sym, lock] of this.underwriterLockup) {
      if (newOffset >= lock.unlockDay) {
        this.underwriterLockup.delete(sym);
        const inst = this.instruments.get(sym);
        const nowSec = Math.floor((this.startDayMsForOffset(Math.min(newOffset, lock.unlockDay)) + OPEN_A * 60_000 - WIB_OFFSET_MS) / 1000);
        const value = inst ? Math.round(lock.shares * inst.last) : 0;
        this.careerLog(`Lock-up ${sym} berakhir: ${(lock.shares / LOT_SIZE).toLocaleString("id-ID")} lot penjamin kini bebas dijual (nilai ±Rp${(value / 1e9).toFixed(1)} miliar).`);
        this.newsFeed.unshift({ id: `NWS-LOCK-${sym}-${newOffset}`, time: nowSec, symbol: sym, kind: "CORP_ACTION", sentiment: "NEUTRAL", impactPercent: 0,
          headline: `Lock-up saham penjamin ${sym} berakhir`, body: `Masa lock-up jatah underwriter ${sym} berakhir; saham kini bebas diperdagangkan. (Fiksi.)` });
      }
    }
    // Pay dividends for any ex-date crossed while holding shares.
    for (let day = prevOffset + 1; day <= newOffset; day += 1) {
      const dayMs = this.startDayMsForOffset(day);
      const doy = dayOfYear(dayMs);
      const year = new Date(dayMs).getUTCFullYear();
      for (const [symbol, position] of this.positions) {
        if (position.shares <= 0) continue;
        const state = this.instruments.get(symbol);
        if (!state || state.dividendPerShare <= 0) continue;
        const key = `${symbol}-${year}`;
        if (state.divExDay === doy && !this.paidDividends.has(key)) {
          this.paidDividends.add(key);
          const amount = state.dividendPerShare * position.shares;
          this.cash += amount;
          this.dividends.unshift({
            id: `DIV-${String(++this.dividendSequence).padStart(5, "0")}`,
            symbol, perShare: state.dividendPerShare, shares: position.shares, amount,
            paidAt: new Date(dayMs + OPEN_A * 60_000 - WIB_OFFSET_MS).toISOString(),
          });
        }
      }
    }
    // IPO lifecycle: close book-building -> allotment; listing day -> go live.
    for (const ipo of this.ipos) {
      const nowSec = Math.floor((this.startDayMsForOffset(Math.min(newOffset, ipo.listingDay)) + OPEN_A * 60_000 - WIB_OFFSET_MS) / 1000);
      if (newOffset >= ipo.bookOpenDay && (this.ipoPhase.get(ipo.symbol) === "BOOKBUILDING") && prevOffset < ipo.bookOpenDay) {
        this.newsFeed.unshift({ id: `NWS-IPO-${ipo.symbol}-O`, time: nowSec, symbol: ipo.symbol, kind: "IPO", sentiment: "NEUTRAL", impactPercent: 0,
          headline: `Book-building IPO ${ipo.symbol} dibuka`, body: `${ipo.name} membuka masa penawaran awal pada rentang Rp${ipo.priceLow}-Rp${ipo.priceHigh}. (Peristiwa fiksi untuk simulasi.)` });
      }
      // Determine final price + allotment right after book close.
      if (newOffset > ipo.bookCloseDay && ipo.finalPrice === 0) {
        this.settleIpoAllotment(ipo, nowSec);
      }
      // List the stock on its listing day.
      if (newOffset >= ipo.listingDay && !this.ipoListed.has(ipo.symbol)) {
        this.listIpo(ipo, nowSec);
      }
    }
  }

  private settleIpoAllotment(ipo: IpoDef, nowSec: number): void {
    // Demand is driven by the offering's QUALITY: a strong prospectus + a top
    // underwriter attracts heavy oversubscription (hot deal); a weak one sees
    // tepid demand. quality 0..~108.
    const quality = ipo.prospectusScore + (ipo.underwriter.grade === "TOP" ? 20 : ipo.underwriter.grade === "MID" ? 5 : -15);
    // Oversubscription multiple: hot deals 5-15x, weak deals <1x (undersubscribed).
    const demandMult = quality >= 90 ? 8 + (quality - 90) : quality >= 70 ? 3 + (quality - 70) / 6 : quality >= 50 ? 1 + (quality - 50) / 20 : 0.5 + quality / 150;
    const offeredLots = ipo.sharesOffered / LOT_SIZE;
    const subscribed = this.ipoSubscribedLots.get(ipo.symbol) ?? 0;
    const ratio = Math.max(0.4, demandMult) + subscribed / offeredLots;
    this.ipoSubRatio.set(ipo.symbol, ratio);
    // Final price: hot deals price at the top of the range, weak at the bottom.
    ipo.finalPrice = quality >= 75 ? ipo.priceHigh : quality >= 55 ? Math.round((ipo.priceLow + ipo.priceHigh) / 2) : ipo.priceLow;

    if (subscribed > 0) {
      // Allotment: retail pooling scaled back by oversubscription. Clearly
      // reported as a percentage of what the user asked for.
      const allotted = ratio > 1 ? Math.max(1, Math.floor(subscribed / ratio)) : subscribed;
      this.ipoAllottedLots.set(ipo.symbol, allotted);
      const reservedCost = ipo.priceHigh * subscribed * LOT_SIZE * (1 + this.buyFeeRate);
      const finalCost = ipo.finalPrice * allotted * LOT_SIZE * (1 + this.buyFeeRate);
      this.cash += (reservedCost - finalCost);
      const pct = Math.round((allotted / subscribed) * 1000) / 10;
      this.newsFeed.unshift({ id: `NWS-IPO-${ipo.symbol}-A`, time: nowSec, symbol: ipo.symbol, kind: "IPO", sentiment: "NEUTRAL", impactPercent: 0,
        headline: `Penjatahan IPO ${ipo.symbol}: ${ratio.toFixed(1)}x oversubscribed`, body: `Harga final Rp${ipo.finalPrice} (lead: ${ipo.underwriter.name}). Anda dijatah ${allotted} lot dari ${subscribed} lot (${pct}%). (Fiksi.)` });
    }
  }

  private listIpo(ipo: IpoDef, nowSec: number): void {
    this.ipoListed.add(ipo.symbol);
    this.ipoPhase.set(ipo.symbol, "LISTED");
    if (ipo.finalPrice === 0) ipo.finalPrice = Math.round((ipo.priceLow + ipo.priceHigh) / 2);

    // Create a fresh tradable instrument anchored at the offer price.
    const entry: UniverseEntry = { symbol: ipo.symbol, name: ipo.name, sector: ipo.sector, board: ipo.board, status: "ACTIVE", reference: ipo.finalPrice };
    const series = buildDailySeries(entry.symbol, entry.reference, HISTORY_DAYS, FUTURE_DAYS, this.startDayMs);
    const tick = this.tickFor(entry.reference);
    const fundamentals = fundamentalsFor(entry.symbol, entry.board, entry.reference);
    const state: InstrumentState = {
      symbol: entry.symbol, name: entry.name, sector: entry.sector, board: entry.board,
      status: "ACTIVE", reference: entry.reference, last: entry.reference, change: 0, changePercent: 0,
      bid: Math.max(tick, entry.reference - tick), offer: entry.reference + tick, volume: 0,
      dayOpen: entry.reference, dayHigh: entry.reference, dayLow: entry.reference,
      marketCap: fundamentals.marketCap, sharesOutstanding: fundamentals.sharesOutstanding,
      liquidityTier: fundamentals.liquidityTier,
      capCategory: fundamentals.capCategory, msci: fundamentals.msci,
      dividendPerShare: fundamentals.dividendPerShare, per: fundamentals.per, pbv: fundamentals.pbv,
      ara: 0, arb: 0, shareholders: fundamentals.shareholders, userControls: false,
      freeFloatPercent: fundamentals.freeFloatPercent, freeFloatShares: fundamentals.freeFloatShares,
      floatAvailableShares: fundamentals.freeFloatShares, floatAbsorbedPercent: 0,
      bids: [], asks: [],
      fundamentals, series, intraday: [], intradayDayIndex: -1, revealed: 0,
      divExDay: 40 + (hashCode(entry.symbol) % 260), impactPct: 0, prevClose: entry.reference,
      absorbedFloatShares: 0, pinnedPrice: 0, distributing: false,
      dayNetLots: 0, dayTradedShares: 0, dayTradedDayIndex: -1,
      araStreak: 0, arbStreak: 0, umaFlagged: false, suspendUntilDay: 0,
      ipoListedDay: this.dayOffset(), ipoMomentumDir: 0, ipoMomentumDays: 22, npcDailyVolume: 0,
    };
    this.instruments.set(ipo.symbol, state);

    // Credit allotted shares to the user at the offer price.
    const allotted = this.ipoAllottedLots.get(ipo.symbol) ?? 0;
    if (allotted > 0) {
      const shares = allotted * LOT_SIZE;
      const cost = ipo.finalPrice * shares;
      const pos = this.positions.get(ipo.symbol) ?? { shares: 0, averageCost: 0 };
      pos.shares += shares;
      pos.averageCost = ipo.finalPrice;
      this.positions.set(ipo.symbol, pos);
      void cost;
    }
    // Debut performance from underwriter quality + prospectus + demand. Strong
    // deals gap up (often ARA); weak deals can open flat or even ARB day one.
    const band = this.araArbPercent(ipo.finalPrice);
    const quality = ipo.prospectusScore + (ipo.underwriter.grade === "TOP" ? 20 : ipo.underwriter.grade === "MID" ? 5 : -15);
    const ratio = this.ipoSubRatio.get(ipo.symbol) ?? 1;
    let pop: number;
    if (quality >= 90 && ratio > 4) pop = band;          // ARA debut (CDIA/COIN-style)
    else if (quality >= 75) pop = band * 0.6;             // strong
    else if (quality >= 55) pop = 3;                      // mild positive
    else if (quality >= 40) pop = -band * 0.4;            // weak, drifts down
    else pop = -band;                                     // ARB day one (JELI/JECX-style)
    state.pinnedPrice = 0;
    state.impactPct = Math.max(-band, Math.min(band, pop));
    // Post-listing IPO momentum: for ~1 month the stock behaves like a fresh
    // listing — strong deals keep gapping up (chain ARA), weak ones keep
    // bleeding (chain ARB), before settling into normal trading.
    state.ipoMomentumDir = quality >= 75 ? 1 : quality < 45 ? -1 : 0;
    state.ipoMomentumDays = 22;

    // Underwriter mandate: if the player underwrote this IPO, they receive an
    // allocation of penjamin/founder shares at the offer price, and their
    // chosen distribution strategy shapes the debut.
    if (this.career.mandates.includes(ipo.symbol)) {
      const plan = this.ipoDistributionPlan.get(ipo.symbol);
      const uwLots = Math.max(1, Math.floor((ipo.sharesOffered * 0.05) / LOT_SIZE)); // 5% underwriting allotment
      const uwShares = uwLots * LOT_SIZE;
      const pos = this.positions.get(ipo.symbol) ?? { shares: 0, averageCost: 0 };
      const addCost = ipo.finalPrice * uwShares;
      const newShares = pos.shares + uwShares;
      pos.averageCost = ((pos.averageCost * pos.shares) + addCost) / newShares;
      pos.shares = newShares;
      this.positions.set(ipo.symbol, pos);
      this.career.xp += 80;
      // "Pump first" strategy biases the debut strongly positive regardless of
      // base quality (a coordinated support), at the cost of later volatility.
      if (plan?.pumpFirst) {
        state.ipoMomentumDir = 1;
        state.ipoMomentumDays = Math.max(state.ipoMomentumDays, 18);
      }
      // Underwriter shares are LOCKED UP until the chosen distribution day
      // (minimum ~1 month / 22 trading days after listing), mirroring a real
      // IPO lockup. They can't be sold before the lockup lifts.
      const listDay = this.dayOffset();
      const unlockDay = listDay + Math.max(22, plan?.distributeDay ?? 0);
      this.underwriterLockup.set(ipo.symbol, { shares: uwShares, unlockDay });
      this.careerLog(`Jatah underwriter ${ipo.symbol}: ${uwLots} lot @ Rp${ipo.finalPrice} (terkunci ${unlockDay - listDay} hari bursa).`);
      this.newsFeed.unshift({ id: `NWS-IPO-${ipo.symbol}-UW`, time: nowSec, symbol: ipo.symbol, kind: "IPO", sentiment: "NEUTRAL", impactPercent: 0,
        headline: `${ipo.symbol}: jatah penjamin emisi dialokasikan (lock-up)`, body: `Sebagai underwriter, Anda menerima jatah saham ${ipo.symbol} pada harga penawaran, terkunci (lock-up) hingga masa distribusi. Strategi: ${plan?.pumpFirst ? "goreng dulu" : "distribusi bertahap"} mulai H+${plan?.distributeDay ?? 0}. (Fiksi.)` });
    }
    const sentiment = pop > 1 ? "POSITIVE" : pop < -1 ? "NEGATIVE" : "NEUTRAL";
    this.newsFeed.unshift({ id: `NWS-IPO-${ipo.symbol}-L`, time: nowSec, symbol: ipo.symbol, kind: "IPO", sentiment, impactPercent: Math.round(pop * 100) / 100,
      headline: `${ipo.symbol} listing perdana ${pop >= band ? "ARA" : pop <= -band ? "ARB" : ""}`.trim(), body: `${ipo.name} debut di Rp${ipo.finalPrice}. Lead underwriter: ${ipo.underwriter.name} (${ipo.underwriter.grade}). Prospektus skor ${ipo.prospectusScore}/100. (Fiksi.)` });
  }

  private applyNewsImpact(item: NewsItem): void {
    const targets = item.symbol ? [item.symbol]
      : item.sector ? [...this.instruments.values()].filter((s) => s.sector === item.sector).map((s) => s.symbol)
      : [];
    for (const symbol of targets) {
      const state = this.instruments.get(symbol);
      if (!state || state.status === "SUSPEND") continue;
      // News adds to the transient impact (decays over subsequent days).
      const bandPct = this.araArbPercent(state.prevClose);
      state.impactPct = Math.max(-bandPct, Math.min(bandPct, state.impactPct + item.impactPercent));
    }
    // Conglomerate sympathy: single-stock news ripples a fraction of its impact
    // to sibling companies in the same group ("satu grup ikut bergerak").
    if (item.symbol) {
      const group = conglomerateFor(item.symbol);
      if (group) {
        for (const sib of group.members) {
          if (sib === item.symbol) continue;
          const sibState = this.instruments.get(sib);
          if (!sibState || sibState.status === "SUSPEND") continue;
          const sibBand = this.araArbPercent(sibState.prevClose);
          const ripple = item.impactPercent * 0.35;
          sibState.impactPct = Math.max(-sibBand, Math.min(sibBand, sibState.impactPct + ripple));
        }
      }
    }
  }

  // Autonomous "smart money" flow. Each day a handful of institutions decide,
  // based on the stock's own fundamentals + a per-day random draw, to accumulate
  // or distribute. This nudges the impact path (so quality names appreciate,
  // weak ones bleed) and occasionally files an insider report for big moves.
  private simulateInstitutionalFlow(day: number): void {
    const rng = mulberry(hashCode(`inst-${day}`) ^ this.seed);
    for (const state of this.instruments.values()) {
      if (state.status === "SUSPEND") continue;
      // Skip stocks the user has cornered/pinned — their own flow dominates.
      const heldNow = this.positions.get(state.symbol)?.shares ?? 0;
      if (state.pinnedPrice > 0 && heldNow > 0) continue;
      // "Interest" score: quality (low PER, healthy PBV), size and conglomerate
      // membership make a stock a smart-money magnet even without the user.
      const conglo = conglomerateFor(state.symbol) ? 1 : 0;
      const capT = state.marketCap / 1_000_000_000_000;
      const bigMid = capT >= 1 ? 1 : 0;
      const cheap = state.per > 0 && state.per < 15 ? 1 : 0;
      const solidBook = state.pbv > 0 && state.pbv < 2 ? 1 : 0;
      const divPull = state.dividendPerShare > 0 ? 1 : 0;
      // Base directional bias: quality names biased to accumulate.
      const bias = (conglo + bigMid + cheap + solidBook + divPull) - 2; // -2..+3
      const draw = rng() * 6 - 3; // -3..+3 daily noise
      let signal = bias + draw;
      // LIQUIDITY SHAPES BEHAVIOUR:
      //  - HIGH liquidity (blue chips): NPCs trade actively & often, but each
      //    trade barely moves price, so it's STABLE (small, mean-reverting moves).
      //  - LOW liquidity (gorengan): NPCs trade rarely, but when they do the
      //    thin book makes price swing hard (erratic/volatile).
      const actProb = state.liquidityTier === "HIGH" ? 0.85 : state.liquidityTier === "MEDIUM" ? 0.55 : 0.3;
      if (rng() > actProb) continue;
      const band = this.araArbPercent(state.prevClose);
      // Move sensitivity: liquid = damped (stable), illiquid = amplified (wild).
      const liqDamp = state.liquidityTier === "HIGH" ? 0.18 : state.liquidityTier === "MEDIUM" ? 0.4 : 0.85;
      // Mean-reversion for liquid names: pull the transient impact back toward 0
      // so blue chips oscillate calmly instead of drifting to the band.
      if (state.liquidityTier === "HIGH") signal += -state.impactPct * 0.5;
      const nudge = Math.max(-band * liqDamp, Math.min(band * liqDamp, signal / 6 * band * liqDamp));
      state.impactPct = Math.max(-band, Math.min(band, state.impactPct + nudge));
      // NPC turnover shows up as VOLUME: liquid names churn a big % of float per
      // day, thin names barely trade. Recorded so the tape/among looks alive.
      const turnoverFrac = state.liquidityTier === "HIGH" ? 0.04 + rng() * 0.06 : state.liquidityTier === "MEDIUM" ? 0.015 + rng() * 0.03 : 0.002 + rng() * 0.012;
      state.npcDailyVolume = Math.round(state.freeFloatShares * turnoverFrac);
      // Float drift: accumulation shrinks circulating float, distribution grows it.
      const floatDelta = Math.round(state.freeFloatShares * (nudge / band) * 0.02);
      state.floatAvailableShares = Math.max(
        Math.round(state.freeFloatShares * 0.05),
        Math.min(state.freeFloatShares, state.floatAvailableShares - floatDelta),
      );
      // Occasionally, a large institutional block files an insider report.
      if (Math.abs(signal) > 3.2 && rng() < 0.12) {
        const holderPool = state.shareholders.filter((h) => !/free float|masyarakat|publik/i.test(h.name));
        const holder = holderPool.length ? holderPool[Math.floor(rng() * holderPool.length)].name : "Investor institusi";
        const side: "BUY" | "SELL" = signal > 0 ? "BUY" : "SELL";
        const blockShares = Math.round(state.freeFloatShares * (0.01 + rng() * 0.03));
        const verb = side === "BUY" ? "akumulasi" : "distribusi";
        this.pushInsiderReport(state.symbol, holder, side, blockShares, state.last, `${holder} ${verb} saham ${state.symbol}`);
      }
    }
  }

  private processTriggers(): void {
    for (const order of [...this.orders].reverse()) {
      if (order.status !== "PENDING") continue;
      const instrument = this.instruments.get(order.symbol);
      if (!instrument || instrument.status === "SUSPEND") continue;
      const last = instrument.last;
      let triggered = false;
      if (order.type === "TAKE_PROFIT") triggered = order.side === "SELL" ? last >= (order.triggerPrice ?? Infinity) : last <= (order.triggerPrice ?? -Infinity);
      else if (order.type === "STOP_LOSS") triggered = order.side === "SELL" ? last <= (order.triggerPrice ?? -Infinity) : last >= (order.triggerPrice ?? Infinity);
      else if (order.type === "TRAILING_STOP") {
        const trail = order.trailPercent ?? 0;
        if (order.side === "SELL") { order.trailReference = Math.max(order.trailReference ?? last, last); triggered = last <= order.trailReference * (1 - trail / 100); }
        else { order.trailReference = Math.min(order.trailReference ?? last, last); triggered = last >= order.trailReference * (1 + trail / 100); }
      }
      if (triggered) {
        order.status = "OPEN";
        order.limitPrice = order.side === "SELL" ? instrument.bid : instrument.offer;
        order.updatedAt = this.simIso();
        this.tryFill(order);
      }
    }
  }

  private validate(order: Order): string | undefined {
    const phase = this.phaseAt(this.simTimeMs);
    if (phase !== "OPEN") return `Simulated market is ${phase.replace("_", "-")} — orders match only during OPEN (09:00 WIB)`;
    const instrument = this.instruments.get(order.symbol);
    if (!instrument) return "Unknown symbol";
    if (instrument.status === "SUSPEND") return "This stock is SUSPENDED — trading is halted";
    if (order.side !== "BUY" && order.side !== "SELL") return "Side must be BUY or SELL";
    if (!Number.isSafeInteger(order.lots) || order.lots <= 0) return "Lots must be a positive integer";
    if (!Number.isSafeInteger(order.limitPrice) || order.limitPrice <= 0) return "Price must be a positive integer";
    const tick = this.tickFor(order.limitPrice);
    if (order.limitPrice % tick !== 0) return `Price must conform to the educational tick of Rp${tick}`;
    if (order.type === "TAKE_PROFIT" || order.type === "STOP_LOSS") {
      if (!Number.isSafeInteger(order.triggerPrice ?? Number.NaN) || (order.triggerPrice ?? 0) <= 0) return "Trigger price must be a positive integer";
      if ((order.triggerPrice ?? 0) % this.tickFor(order.triggerPrice ?? 1) !== 0) return "Trigger price must conform to the tick size";
    }
    if (order.type === "TRAILING_STOP") {
      const trail = order.trailPercent ?? 0;
      if (!(trail >= 0.5 && trail <= 50)) return "Trailing distance must be between 0.5% and 50%";
    }
    if (order.side === "BUY") {
      const account = this.accountSnapshot() as { buyingPower: number };
      // Only reject if you can't afford even one lot at the best offer. Larger
      // orders fill as much as cash allows (the rest is dropped), so a big buy
      // can still sweep the book and lock ARA.
      const oneLot = instrument.offer * LOT_SIZE * (1 + this.buyFeeRate);
      if (oneLot > account.buyingPower + 0.000001) return "Insufficient buying power for even one lot";
    } else {
      const position = this.positions.get(order.symbol) ?? { shares: 0, averageCost: 0 };
      const reserved = this.reservedSellShares(order.symbol);
      if (order.shares > position.shares - reserved) return "Insufficient available holdings";
    }
    return undefined;
  }

  private tryFill(order: Order): void {
    const instrument = this.instruments.get(order.symbol);
    if (!instrument || instrument.status === "SUSPEND") return;
    if (order.status !== "OPEN" && order.status !== "PARTIAL") return;
    // Marketable if the limit allows trading at the current price. (The `fill`
    // routine enforces float/cash/daily-budget limits and produces partials.)
    const marketable = order.side === "BUY" ? order.limitPrice >= instrument.last : order.limitPrice <= instrument.last;
    if (marketable) this.fill(order, order.side as Side, instrument);
  }

  // Free-float matching. Buys consume the circulating float; as the available
  // float shrinks, price is pushed up (toward ARA) — cornering a thin float
  // pins price at ARA and, because the pin carries to the next day, ARA can
  // lock for multiple days (berjilid). Sells release absorbed float back into
  // the market, pushing price down toward ARB. Available liquidity per fill is
  // bounded by the float, so small caps move far more easily than large caps.
  private fill(order: Order, side: Side, instrument: InstrumentState): void {
    const remainingShares = order.shares - order.filledShares;
    if (remainingShares <= 0) return;

    const araLimit = this.araPrice(instrument.prevClose);
    const arbLimit = this.arbPrice(instrument.prevClose);
    // A resting order is marketable if its limit allows trading at the current
    // price (buys at/above last, sells at/below last), within the band.
    if (side === "BUY" && order.limitPrice < instrument.last) return;
    if (side === "SELL" && order.limitPrice > instrument.last) return;

    // DAILY float-trading budget: only a fraction of the float changes hands
    // per day, so accumulating (or distributing) a big position takes days.
    const dailyFrac = instrument.liquidityTier === "HIGH" ? 0.18 : instrument.liquidityTier === "MEDIUM" ? 0.12 : 0.08;
    const dailyBudgetLots = Math.max(1, Math.floor((instrument.freeFloatShares / LOT_SIZE) * dailyFrac));
    const tradedTodayLots = Math.floor(instrument.dayTradedShares / LOT_SIZE);
    const remainingDailyLots = Math.max(0, dailyBudgetLots - tradedTodayLots);
    if (remainingDailyLots <= 0) return; // today's quota used up — waits for tomorrow

    // How many lots the user is DEMANDING this attempt (what they want minus
    // what's already filled), and how many can actually change hands.
    const demandLots = Math.max(1, remainingShares / LOT_SIZE);
    const floatLotsAvail = Math.max(0, Math.floor(instrument.floatAvailableShares / LOT_SIZE));
    let capacityLots = Math.min(remainingDailyLots, side === "BUY" ? floatLotsAvail : Infinity);
    if (side === "BUY") {
      const cashLots = Math.floor((this.cash / (1 + this.buyFeeRate)) / (Math.max(1, instrument.last) * LOT_SIZE));
      capacityLots = Math.min(capacityLots, cashLots);
    }
    const fillLots = Math.min(demandLots, capacityLots);
    // Can the user actually do anything? A BUY needs cash for at least one lot;
    // a SELL always can (they hold the shares). If a BUY can't afford one lot,
    // bail — otherwise proceed even if fillLots is 0 (dry-float pressure).
    const cashOkForOne = side === "SELL" || this.cash >= instrument.last * LOT_SIZE * (1 + this.buyFeeRate);
    if (fillLots <= 0 && !cashOkForOne) return;

    // PRICE PRESSURE is driven by DEMAND, not just matched volume. Pressing a
    // full day's budget worth of net buying pushes a full +band move (locks
    // ARA); net selling pushes -band (ARB). When the float is dry ("kering"),
    // the demand still moves the price toward ARA even though few/zero shares
    // actually match — scarcity IS the upward pressure. Because yesterday's
    // pinned close is today's reference, pressing the same way day after day
    // locks ARA/ARB repeatedly (berjilid).
    const bandPct = this.araArbPercent(instrument.prevClose);
    const dir = side === "BUY" ? 1 : -1;
    // Pressure lots = the demand (capped to a day's budget), not the fill.
    const pressureLots = Math.min(demandLots, Math.max(1, dailyBudgetLots));
    const netLotsAfter = instrument.dayNetLots + dir * pressureLots;
    // Drier stock = more sensitive: as the free float gets absorbed, a smaller
    // volume is needed to move the price a full band. Sensitivity ranges from
    // 1x (full float available) up to 4x (almost fully cornered).
    const wetFrac = instrument.freeFloatShares > 0 ? Math.max(0.02, instrument.floatAvailableShares / instrument.freeFloatShares) : 1;
    const drynessMult = 1 + (1 - wetFrac) * 3;
    const dayFrac = Math.max(-1, Math.min(1, (netLotsAfter / dailyBudgetLots) * drynessMult));
    let endPrice = this.alignToTick(Math.max(1, Math.min(araLimit, Math.max(arbLimit, instrument.prevClose * (1 + dayFrac * bandPct / 100)))));
    // Directional guard: buying must never PUSH THE PRICE DOWN and selling must
    // never push it UP. If today's price already sits above prevClose (e.g. an
    // IPO gapping up on momentum, or news), a buy holds/raises from `last`, not
    // from prevClose — otherwise a small buy would collapse a rallying stock.
    if (side === "BUY") endPrice = Math.min(araLimit, Math.max(endPrice, instrument.last));
    else endPrice = Math.max(arbLimit, Math.min(endPrice, instrument.last));

    // Dry-float / pressure-only path: price moves but (almost) nothing matches.
    if (fillLots <= 0) {
      instrument.dayNetLots = netLotsAfter;
      instrument.pinnedPrice = endPrice;
      instrument.distributing = side === "SELL";
      instrument.dayTradedShares += LOT_SIZE; // count against the daily quota
      this.syncMarket();
      return; // order stays OPEN/PARTIAL and keeps working next session
    }

    // Execution price is between the current price and where the day pushes it.
    const startPrice = Math.max(1, instrument.last);
    const avgPriceRaw = (startPrice + endPrice) / 2;
    const filledShares = fillLots * LOT_SIZE;
    const grossAmount = Math.round(avgPriceRaw * filledShares);
    const avgPrice = grossAmount / filledShares;
    const fee = grossAmount * (side === "BUY" ? this.buyFeeRate : this.sellFeeRate);
    const netAmount = side === "BUY" ? grossAmount + fee : grossAmount - fee;

    // Record net flow and pin the market to where today's flow pushed it.
    instrument.dayNetLots = netLotsAfter;
    instrument.pinnedPrice = endPrice;
    instrument.distributing = side === "SELL";

    const current = this.positions.get(order.symbol) ?? { shares: 0, averageCost: 0 };
    let realizedPnl = 0;
    if (side === "BUY") {
      const newShares = current.shares + filledShares;
      current.averageCost = ((current.averageCost * current.shares) + grossAmount + fee) / newShares;
      current.shares = newShares; this.cash -= netAmount; this.positions.set(order.symbol, current);
    } else {
      realizedPnl = netAmount - current.averageCost * filledShares;
      current.shares -= filledShares; this.cash += netAmount; this.realizedPnl += realizedPnl;
      if (current.shares === 0) this.positions.delete(order.symbol); else this.positions.set(order.symbol, current);
    }

    // Record today's traded volume against the daily budget.
    instrument.dayTradedShares += filledShares;

    order.filledShares += filledShares;
    const now = this.simIso();
    order.updatedAt = now;
    // Volume-weighted running fill price across partial fills.
    const prevFilled = (order.fillPrice ?? 0) * (order.filledShares - filledShares);
    order.fillPrice = this.alignToTick((prevFilled + grossAmount) / order.filledShares);
    order.grossAmount = (order.grossAmount ?? 0) + grossAmount;
    order.fee = (order.fee ?? 0) + fee;
    order.netAmount = (order.netAmount ?? 0) + netAmount;
    if (order.filledShares >= order.shares) { order.status = "MATCHED"; order.filledAt = now; }
    else order.status = "PARTIAL";

    this.transactions.unshift({
      id: `TRX-${String(++this.transactionSequence).padStart(6, "0")}`,
      orderId: order.id, symbol: order.symbol, side, lots: fillLots, shares: filledShares,
      price: this.alignToTick(avgPrice), grossAmount, fee, netAmount, realizedPnl, executedAt: now,
    });
    this.syncMarket();
  }

  private openBuyOrders(): Order[] {
    return this.orders.filter((o) => (o.status === "OPEN" || o.status === "PENDING" || o.status === "PARTIAL") && o.side === "BUY");
  }

  private reservedSellShares(symbol: string): number {
    const working = this.orders
      .filter((o) => (o.status === "OPEN" || o.status === "PENDING" || o.status === "PARTIAL") && o.side === "SELL" && o.symbol === symbol)
      .reduce((s, o) => s + (o.shares - o.filledShares), 0);
    return working + this.lockedShares(symbol);
  }

  // Underwriter shares still under lock-up (cannot be sold yet).
  private lockedShares(symbol: string): number {
    const lock = this.underwriterLockup.get(symbol);
    if (!lock) return 0;
    if (this.dayOffset() >= lock.unlockDay) return 0;
    return lock.shares;
  }

  sessionSnapshot(): object {
    const phase = this.phaseAt(this.simTimeMs);
    const labels: Record<SessionStatus, string> = {
      PRE_OPEN: "Pre-opening (08:45 WIB)", OPEN: "Simulated market open",
      BREAK: "Trading break (12:00-13:30 WIB)", CLOSED: "Simulated market closed",
    };
    return {
      status: phase, label: labels[phase], clock: this.wibClock(this.simTimeMs), date: this.wibDate(this.simTimeMs),
      simTime: this.simIso(),
      nextEvent: phase === "OPEN" ? "Auto-simulation advances 5 minutes per tick" : "Use Skip to jump to the next 09:00 WIB open",
    };
  }

  private phaseAt(ms: number): SessionStatus {
    const wib = new Date(ms + WIB_OFFSET_MS);
    const weekday = wib.getUTCDay();
    if (weekday === 0 || weekday === 6) return "CLOSED";
    const minutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    if (minutes >= PRE_OPEN && minutes < OPEN_A) return "PRE_OPEN";
    if (minutes >= OPEN_A && minutes < CLOSE_A) return "OPEN";
    if (minutes >= CLOSE_A && minutes < OPEN_B) return "BREAK";
    if (minutes >= OPEN_B && minutes < CLOSE_B) return "OPEN";
    return "CLOSED";
  }

  private tradingMinutes(ms: number): number {
    const wib = new Date(ms + WIB_OFFSET_MS);
    const minutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    if (minutes < OPEN_A) return 0;
    if (minutes <= CLOSE_A) return minutes - OPEN_A;
    if (minutes < OPEN_B) return CLOSE_A - OPEN_A;
    if (minutes <= CLOSE_B) return (CLOSE_A - OPEN_A) + (minutes - OPEN_B);
    return SESSION_MINUTES;
  }

  private dayStartOf(ms: number): number { return Math.floor((ms + WIB_OFFSET_MS) / DAY_MS) * DAY_MS; }
  private startDayMsForOffset(offset: number): number {
    // Walk weekdays forward from the start day; O(offset), only used on day change.
    let cursor = this.startDayMs; let seen = 0;
    while (seen < offset) { cursor += DAY_MS; const d = new Date(cursor).getUTCDay(); if (d !== 0 && d !== 6) seen += 1; }
    return cursor;
  }
  private simIso(): string { return new Date(this.simTimeMs).toISOString(); }
  private wibClock(ms: number): string { const w = new Date(ms + WIB_OFFSET_MS); return `${String(w.getUTCHours()).padStart(2, "0")}:${String(w.getUTCMinutes()).padStart(2, "0")}`; }
  private wibDate(ms: number): string { return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10); }
  private tickFor(price: number): number { return this.bands.find((b) => b.upTo === null || price < b.upTo)!.tick; }
  private alignToTick(price: number): number { const t = this.tickFor(price); return Math.max(t, Math.round(price / t) * t); }

  private publicConfig(): object {
    return {
      lotSize: LOT_SIZE, buyFeeRate: this.buyFeeRate, sellFeeRate: this.sellFeeRate,
      initialCash: this.initialCash, minCash: MIN_CASH, maxCash: MAX_CASH,
      tickBands: this.bands.map((b) => ({ ...b })),
      tickBandDisclaimer: "Configurable educational simulation bands; not claimed to be official IDX rules.",
      marketSeed: this.seed, bucketMinutes: BUCKET_MINUTES,
      timeframes: ["1D", "1W", "1M", "YTD", "1Y", "3Y", "5Y"],
      tradingHours: "09:00-12:00 & 13:30-15:00 WIB (simulated)",
      universeSize: this.instruments.size, orderbookLevels: ORDERBOOK_LEVELS,
    };
  }
}

function r2(v: number): number { return Math.round(v * 100) / 100; }
function hashCode(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(seed: number): () => number { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dayOfYear(ms: number): number { const d = new Date(ms); const start = Date.UTC(d.getUTCFullYear(), 0, 0); return Math.floor((ms - start) / DAY_MS); }
function clampCash(v: number): number { return Math.max(MIN_CASH, Math.min(MAX_CASH, Math.round(v))); }
function readPositiveNumber(raw: string | undefined, fallback: number): number { const p = Number(raw); return Number.isFinite(p) && p > 0 ? p : fallback; }
function readRate(raw: string | undefined, fallback: number): number { const p = Number(raw); return Number.isFinite(p) && p >= 0 && p < 1 ? p : fallback; }
function readBands(raw: string | undefined): TickBand[] {
  if (!raw) return DEFAULT_BANDS;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length === 0) return DEFAULT_BANDS;
    const bands = value.map((item): TickBand | null => {
      if (typeof item !== "object" || item === null) return null;
      const record = item as Record<string, unknown>;
      const upTo = record.upTo === null ? null : Number(record.upTo);
      const tick = Number(record.tick);
      return (upTo === null || Number.isFinite(upTo)) && Number.isSafeInteger(tick) && tick > 0 ? { upTo, tick } : null;
    });
    if (bands.some((b) => b === null) || bands.at(-1)?.upTo !== null) return DEFAULT_BANDS;
    return (bands as TickBand[]).sort((a, b) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity));
  } catch { return DEFAULT_BANDS; }
}
