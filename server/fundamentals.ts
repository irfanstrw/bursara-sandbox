import type { Board } from "./universe.js";

// Curated approximate market caps (IDR trillion) for well-known large caps so
// mcap feels believable. Values are rough educational figures, not official.
const CURATED_MCAP_T: Record<string, number> = {
  BBCA: 1100, BBRI: 620, BMRI: 560, BBNI: 200, TLKM: 300, ASII: 210, UNVR: 130,
  ICBP: 135, INDF: 90, HMSP: 75, GGRM: 40, AMMN: 620, BREN: 900, TPIA: 700,
  DCII: 92, PANI: 180, CUAN: 240, ADRO: 80, PTBA: 33, UNTR: 98, ITMG: 30,
  KLBF: 67, CPIN: 80, MDKA: 55, ANTM: 38, INCO: 36, SMGR: 24, INTP: 25,
  MEGA: 41, BRIS: 130, ISAT: 70, EXCL: 29, TOWR: 40, BUKA: 12, GOTO: 100,
  MYOR: 55, AMRT: 100, JSMR: 34, PGAS: 39, INKP: 45, SRTG: 29, MTEL: 57,
};

export type LiquidityTier = "HIGH" | "MEDIUM" | "LOW";
export type CapCategory = "LARGE" | "MID" | "SMALL";

export interface Shareholder {
  name: string;
  percent: number;
}

export interface Fundamentals {
  sharesOutstanding: number; // number of shares
  marketCap: number; // IDR
  liquidityTier: LiquidityTier;
  capCategory: CapCategory;
  msci: boolean; // part of the (simulated) MSCI index
  dividendPerShare: number; // annual, IDR per share (0 = none)
  per: number; // price-to-earnings (educational, fictional)
  pbv: number; // price-to-book (educational, fictional)
  shareholders: Shareholder[]; // holders with >= 1% (public float is the remainder)
  freeFloatPercent: number; // % of shares circulating in the market
  freeFloatShares: number;  // absolute float shares
}

// IDX-style cap categories: large >= 10T, mid 1T..10T, else small.
export function capCategoryFor(marketCap: number): CapCategory {
  if (marketCap >= 10_000_000_000_000) return "LARGE";
  if (marketCap >= 1_000_000_000_000) return "MID";
  return "SMALL";
}

const HOLDER_NAMES = [
  "PT Investasi Nusantara", "Yayasan Dana Pensiun", "Global Emerging Markets Fund",
  "PT Sarana Modal Utama", "Vanguard-style Index Fund", "PT Karya Investama",
  "Family Holding Co.", "Employee Cooperative", "PT Mitra Kapital", "Sovereign Wealth Fund",
];

function buildShareholders(symbol: string, h: number): { holders: Shareholder[]; floatPercent: number } {
  const founderPct = 25 + (h % 40); // 25%..64%
  const holders: Shareholder[] = [{ name: `PT ${symbol} Investama (Pengendali)`, percent: founderPct }];
  let remaining = 100 - founderPct;
  // Reserve a sensible minimum public float (IDX free-float rules), then split
  // the rest among a few named institutions.
  const minFloat = Math.max(8, Math.min(remaining - 2, 12));
  let distributable = remaining - minFloat;
  const count = 2 + (h % 3);
  const usedNames = new Set<string>();
  for (let i = 0; i < count && distributable > 3; i += 1) {
    const pct = Math.max(2, Math.round(distributable * (0.2 + ((h >> (i + 1)) % 30) / 100)));
    if (pct < 2 || pct > distributable) break;
    let name = HOLDER_NAMES[(h + i) % HOLDER_NAMES.length];
    if (usedNames.has(name)) name = HOLDER_NAMES[(h + i + 3) % HOLDER_NAMES.length];
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    holders.push({ name, percent: pct });
    distributable -= pct;
  }
  // The public free float is the BALANCING item so the cap table sums to
  // EXACTLY 100% (float = whatever named holders don't hold).
  const namedTotal = holders.reduce((s, x) => s + x.percent, 0);
  const floatPercent = Math.max(1, 100 - namedTotal);
  holders.push({ name: "Publik (free float)", percent: floatPercent });
  return { holders, floatPercent };
}

function hash(symbol: string, salt: number): number {
  let h = salt >>> 0;
  for (let i = 0; i < symbol.length; i += 1) h = (Math.imul(h, 31) + symbol.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

// Default mcap (IDR trillion) by board when not curated.
function boardBaseMcapT(board: Board): number {
  switch (board) {
    case "UTAMA": return 15;
    case "PENGEMBANGAN": return 2;
    case "EKONOMI BARU": return 8;
    case "AKSELERASI": return 0.3; // small "gorengan" — very easy to move
  }
}

export function fundamentalsFor(symbol: string, board: Board, reference: number): Fundamentals {
  const h = hash(symbol, 0x51ed270b);
  let mcapT = CURATED_MCAP_T[symbol];
  if (mcapT === undefined) {
    const base = boardBaseMcapT(board);
    const variance = 0.4 + (h % 1000) / 1000 * 2.2; // 0.4x .. 2.6x
    mcapT = Math.max(0.15, base * variance);
  }
  const marketCap = Math.round(mcapT * 1_000_000_000_000);
  const sharesOutstanding = Math.max(1_000_000, Math.round(marketCap / reference));

  const liquidityTier: LiquidityTier =
    marketCap >= 50_000_000_000_000 ? "HIGH" :
    marketCap >= 5_000_000_000_000 ? "MEDIUM" : "LOW";

  // Dividend: larger, mature caps pay; small caps often don't. Yield 0-6%.
  const yieldPct = liquidityTier === "HIGH" ? 2 + (h % 300) / 100
    : liquidityTier === "MEDIUM" ? (h % 400) / 100
    : (h % 150) / 100 < 0.4 ? 0 : (h % 150) / 100;
  const dividendPerShare = Math.round(reference * yieldPct / 100);

  const per = Math.round((6 + (h % 2800) / 100) * 10) / 10; // 6 .. 34
  const pbv = Math.round((0.4 + (h % 550) / 100) * 100) / 100; // 0.4 .. 5.9
  const capCategory = capCategoryFor(marketCap);
  // MSCI (simulated): mostly large caps, some mids.
  const msci = capCategory === "LARGE" || (capCategory === "MID" && h % 3 === 0);
  const { holders: shareholders, floatPercent } = buildShareholders(symbol, h);
  const freeFloatShares = Math.max(1, Math.round(sharesOutstanding * floatPercent / 100));

  return {
    sharesOutstanding, marketCap, liquidityTier, capCategory, msci, dividendPerShare, per, pbv,
    shareholders, freeFloatPercent: floatPercent, freeFloatShares,
  };
}

// ---- Fictional fundamental news ---------------------------------------------

export type NewsKind = "FUNDAMENTAL" | "SECTOR" | "SUSPEND" | "UNSUSPEND" | "CORP_ACTION" | "IPO" | "INSIDER";

export interface NewsItem {
  id: string;
  time: number; // unix seconds (sim time)
  symbol?: string;
  sector?: string;
  kind: NewsKind;
  headline: string;
  body: string;
  sentiment: "POSITIVE" | "NEGATIVE" | "NEUTRAL";
  impactPercent: number; // applied to the stock's reference on reveal
}

export function suspendNews(symbol: string, timeSec: number, reason: string, seedIndex: number): NewsItem {
  return {
    id: `NWS-SP-${seedIndex}`, time: timeSec, symbol, kind: "SUSPEND", sentiment: "NEGATIVE", impactPercent: 0,
    headline: `BEI suspensi saham ${symbol}`,
    body: `Bursa menghentikan sementara perdagangan ${symbol} terkait ${reason}. (Peristiwa fiksi untuk simulasi.)`,
  };
}

export function unsuspendNews(symbol: string, timeSec: number, seedIndex: number): NewsItem {
  return {
    id: `NWS-UN-${seedIndex}`, time: timeSec, symbol, kind: "UNSUSPEND", sentiment: "POSITIVE", impactPercent: 0,
    headline: `Suspensi ${symbol} dibuka kembali`,
    body: `Perdagangan ${symbol} kembali dibuka setelah penjelasan diterima Bursa. (Peristiwa fiksi untuk simulasi.)`,
  };
}

const POSITIVE_TEMPLATES = [
  (s: string) => ({ headline: `${s} membukukan laba kuartalan di atas ekspektasi`, body: `Manajemen ${s} melaporkan pertumbuhan laba bersih yang solid dan menaikkan panduan kinerja untuk sisa tahun. (Berita fiksi untuk simulasi.)` }),
  (s: string) => ({ headline: `${s} umumkan ekspansi kapasitas baru`, body: `${s} mengalokasikan belanja modal untuk memperluas kapasitas produksi, yang diperkirakan mendongkrak pendapatan. (Berita fiksi.)` }),
  (s: string) => ({ headline: `${s} raih kontrak strategis jangka panjang`, body: `${s} menandatangani kontrak multi-tahun yang memberikan visibilitas pendapatan lebih baik. (Berita fiksi.)` }),
  (s: string) => ({ headline: `Analis menaikkan target harga ${s}`, body: `Sejumlah sekuritas menaikkan rekomendasi setelah fundamental ${s} membaik. (Berita fiksi, bukan rekomendasi.)` }),
];
const NEGATIVE_TEMPLATES = [
  (s: string) => ({ headline: `${s} laporkan margin tertekan biaya`, body: `Kenaikan biaya bahan baku menekan margin ${s} pada kuartal berjalan. (Berita fiksi untuk simulasi.)` }),
  (s: string) => ({ headline: `${s} tunda proyek ekspansi`, body: `${s} menunda sebagian rencana ekspansi karena kondisi pasar yang menantang. (Berita fiksi.)` }),
  (s: string) => ({ headline: `Arus kas ${s} melemah kuartal ini`, body: `Laporan menunjukkan tekanan pada arus kas operasi ${s}. (Berita fiksi.)` }),
];
const SECTOR_TEMPLATES = [
  (sec: string) => ({ headline: `Sentimen sektor ${sec} menguat`, body: `Kebijakan dan permintaan mendukung emiten di sektor ${sec}. (Berita fiksi untuk simulasi.)`, sentiment: "POSITIVE" as const }),
  (sec: string) => ({ headline: `Tekanan global membebani sektor ${sec}`, body: `Faktor eksternal menekan valuasi emiten sektor ${sec}. (Berita fiksi.)`, sentiment: "NEGATIVE" as const }),
];

// Deterministically generate a news item for a given "news day index".
export function generateNews(index: number, timeSec: number, symbols: { symbol: string; sector: string }[]): NewsItem {
  const h = hash(`news-${index}`, 0x2f9e21c7);
  const isSector = h % 5 === 0;
  if (isSector && symbols.length) {
    const sector = symbols[h % symbols.length].sector;
    const tpl = SECTOR_TEMPLATES[h % SECTOR_TEMPLATES.length](sector);
    const impact = (tpl.sentiment === "POSITIVE" ? 1 : -1) * (0.5 + (h % 150) / 100);
    return { id: `NWS-${index}`, time: timeSec, sector, kind: "SECTOR", headline: tpl.headline, body: tpl.body, sentiment: tpl.sentiment, impactPercent: Math.round(impact * 100) / 100 };
  }
  const pick = symbols[h % Math.max(1, symbols.length)];
  const positive = (h >> 3) % 2 === 0;
  const tpl = positive
    ? POSITIVE_TEMPLATES[h % POSITIVE_TEMPLATES.length](pick.symbol)
    : NEGATIVE_TEMPLATES[h % NEGATIVE_TEMPLATES.length](pick.symbol);
  const magnitude = 0.8 + (h % 400) / 100; // 0.8% .. 4.8%
  const impact = (positive ? 1 : -1) * magnitude;
  return {
    id: `NWS-${index}`, time: timeSec, symbol: pick.symbol, kind: "FUNDAMENTAL",
    headline: tpl.headline, body: tpl.body,
    sentiment: positive ? "POSITIVE" : "NEGATIVE",
    impactPercent: Math.round(impact * 100) / 100,
  };
}
