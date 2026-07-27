import type { Board } from "./universe.js";

export type IpoPhase = "BOOKBUILDING" | "ALLOTMENT" | "LISTED";

// Underwriter quality tiers. A strong lead underwriter (like the big houses
// behind hot listings) tends to price well and support a strong debut; a weak
// one is associated with poor debuts (even ARB day one). Fictional/educational.
export type UnderwriterGrade = "TOP" | "MID" | "WEAK";

export interface Underwriter {
  code: string;
  name: string;
  grade: UnderwriterGrade;
}

const UNDERWRITERS: Underwriter[] = [
  { code: "HP", name: "Henan Putihrai Sekuritas", grade: "TOP" },
  { code: "KI", name: "Korea Investment & Sekuritas", grade: "TOP" },
  { code: "MG", name: "Mirae Asset Sekuritas", grade: "TOP" },
  { code: "SS", name: "Samuel Sekuritas", grade: "MID" },
  { code: "PD", name: "Panin Sekuritas", grade: "MID" },
  { code: "EP", name: "Erdikha Elit Sekuritas", grade: "WEAK" },
  { code: "UG", name: "UOB Kay Hian (retail tranche)", grade: "MID" },
  { code: "OD", name: "Onix Danadipa Sekuritas", grade: "WEAK" },
];

export interface IpoDef {
  symbol: string;
  name: string;
  sector: string;
  board: Board;
  priceLow: number;
  priceHigh: number;
  finalPrice: number;
  sharesOffered: number;
  bookOpenDay: number;
  bookCloseDay: number;
  listingDay: number;
  underwriter: Underwriter;
  prospectusScore: number;   // 0-100 fundamental quality of the offering
  retailAllotmentPct: number; // % of the offer set aside for retail (pooling)
}

// symbol, name, sector, board, priceLow, priceHigh, sharesOffered(millions),
// underwriterCode, prospectusScore
const IPO_ROWS: [string, string, string, Board, number, number, number, string, number][] = [
  ["CDIA", "Chandra Daya Investasi Tbk", "Infrastructure", "UTAMA", 190, 190, 12000, "HP", 88],
  ["COIN", "Indokripto Koin Semesta Tbk", "Financials", "PENGEMBANGAN", 100, 100, 5000, "KI", 82],
  ["NUSA", "Nusantara Digital Ventura Tbk", "Technology", "PENGEMBANGAN", 100, 120, 1500, "MG", 74],
  ["OMBK", "Ombak Energi Terbarukan Tbk", "Infrastructure", "UTAMA", 350, 420, 2000, "SS", 68],
  ["JELI", "Jelita Ritel Nusantara Tbk", "Consumer Cyclicals", "AKSELERASI", 90, 110, 600, "EP", 34],
  ["JECX", "Jaya Express Logistik Tbk", "Industrials", "AKSELERASI", 100, 120, 500, "OD", 28],
  ["EMMI", "Emmi Global Makmur Tbk", "Consumer Non-Cyclicals", "AKSELERASI", 100, 130, 450, "OD", 30],
  ["TANI", "Agrikultur Maju Indonesia Tbk", "Consumer Non-Cyclicals", "PENGEMBANGAN", 150, 180, 1200, "PD", 62],
];

export function buildIpoSchedule(): IpoDef[] {
  return IPO_ROWS.map((row, index) => {
    const [symbol, name, sector, board, priceLow, priceHigh, sharesM, uwCode, prospectusScore] = row;
    const uw = UNDERWRITERS.find((u) => u.code === uwCode) ?? UNDERWRITERS[0];
    const bookOpenDay = 4 + index * 22;
    // Retail pooling allotment: bigger, hotter deals reserve less for retail.
    const retailAllotmentPct = sharesM >= 5000 ? 8 : sharesM >= 1000 ? 15 : 25;
    return {
      symbol, name, sector, board, priceLow, priceHigh,
      finalPrice: 0,
      sharesOffered: sharesM * 1_000_000,
      bookOpenDay,
      bookCloseDay: bookOpenDay + 3,
      listingDay: bookOpenDay + 5,
      underwriter: uw,
      prospectusScore,
      retailAllotmentPct,
    };
  });
}
