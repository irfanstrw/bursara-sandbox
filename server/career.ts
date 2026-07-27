// Career-mode progression for the sandbox. The player starts as an ordinary
// retail participant and can climb an investment-banking track (analyst ->
// underwriter) by earning XP and passing certifications, OR act as a business
// owner (via the negotiation / management systems elsewhere). All fictional and
// for education only.

export type CareerRank =
  | "RETAIL"
  | "TRAINEE"
  | "JUNIOR_ANALYST"
  | "ANALYST"
  | "ASSOCIATE"
  | "UNDERWRITER"
  | "LEAD_UNDERWRITER";

export interface RankDef {
  id: CareerRank;
  title: string;
  xpRequired: number;
  certRequired?: string;       // certification id that must be held to reach this rank
  missionsRequired?: string[]; // proven-performance missions that must be completed
  perks: string;
}

// Promotion is EARNED: each rank needs XP (mostly from proven missions), the
// right certification, and specific performance missions completed — not just
// clicking jobs.
export const RANKS: RankDef[] = [
  { id: "RETAIL", title: "Investor Ritel", xpRequired: 0, perks: "Trading mandiri di pasar sekunder." },
  { id: "TRAINEE", title: "Management Trainee (Intern)", xpRequired: 50, missionsRequired: ["FIRST_PROFIT"], perks: "Masuk program magang Bursara Sekuritas." },
  { id: "JUNIOR_ANALYST", title: "Junior Analyst", xpRequired: 150, certRequired: "WPPE", missionsRequired: ["TEN_TRADES", "PROFIT_50M"], perks: "Boleh menerbitkan riset ringan." },
  { id: "ANALYST", title: "Equity Analyst", xpRequired: 350, missionsRequired: ["THREE_SECTORS"], perks: "Coverage emiten & valuasi." },
  { id: "ASSOCIATE", title: "IB Associate", xpRequired: 700, certRequired: "CFA1", missionsRequired: ["PROFIT_500M", "DIVERSIFIED"], perks: "Masuk tim deal ECM." },
  { id: "UNDERWRITER", title: "Underwriter", xpRequired: 1200, certRequired: "WPEE", missionsRequired: ["FIVE_SECTORS", "IPO_HUNTER"], perks: "Boleh mengawal (mandat) IPO & dapat jatah saham penjamin." },
  { id: "LEAD_UNDERWRITER", title: "Lead Underwriter", xpRequired: 2200, missionsRequired: ["PROFIT_5B", "CONTROLLER"], perks: "Pimpin sindikasi IPO besar; atur strategi distribusi." },
];

export interface CertDef {
  id: string;
  name: string;
  cost: number;       // exam cost in cash
  minXp: number;      // XP needed before you can sit the exam
  passChance: number; // base probability of passing
}

export const CERTS: CertDef[] = [
  { id: "WPPE", name: "WPPE — Wakil Perantara Pedagang Efek", cost: 5_000_000, minXp: 120, passChance: 0.7 },
  { id: "CFA1", name: "CFA Level I (fiksi)", cost: 15_000_000, minXp: 500, passChance: 0.55 },
  { id: "WPEE", name: "WPEE — Wakil Penjamin Emisi Efek", cost: 25_000_000, minXp: 900, passChance: 0.55 },
];

// ---- Missions: proven-performance achievements -----------------------------
// Missions are NOT clickable — they auto-complete when the player's real
// trading metrics cross a threshold (profit, number of trades, gains in N
// distinct sectors, diversification, IPO participation, becoming a controller).
// Completing a mission grants XP; XP + certs + required missions gate ranks.

export interface CareerMetrics {
  realizedPnl: number;          // total realized profit (Rp)
  tradeCount: number;           // number of executed trades
  profitableSectors: number;    // distinct sectors with net realized GAIN
  heldSectors: number;          // distinct sectors currently held
  equity: number;               // cash + market value
  ipoAllotments: number;        // number of IPOs the user got an allotment in
  isController: boolean;        // controls >=1 company
}

export interface MissionDef {
  id: string;
  label: string;
  desc: string;
  xp: number;
  // Returns [done, progress 0..1] given current metrics.
  check: (m: CareerMetrics) => [boolean, number];
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const MISSIONS: MissionDef[] = [
  { id: "FIRST_PROFIT", label: "Profit pertama", desc: "Bukukan realized profit pertama (jual di atas modal).", xp: 40,
    check: (m) => [m.realizedPnl > 0, clamp01(m.realizedPnl / 1)] },
  { id: "TEN_TRADES", label: "Jam terbang", desc: "Selesaikan 10 transaksi (match).", xp: 60,
    check: (m) => [m.tradeCount >= 10, clamp01(m.tradeCount / 10)] },
  { id: "PROFIT_50M", label: "Cuan Rp50 juta", desc: "Kumpulkan total realized profit Rp50 juta.", xp: 80,
    check: (m) => [m.realizedPnl >= 50_000_000, clamp01(m.realizedPnl / 50_000_000)] },
  { id: "THREE_SECTORS", label: "Cuan 3 sektor", desc: "Raih profit dari 3 sektor berbeda.", xp: 120,
    check: (m) => [m.profitableSectors >= 3, clamp01(m.profitableSectors / 3)] },
  { id: "PROFIT_500M", label: "Cuan Rp500 juta", desc: "Kumpulkan total realized profit Rp500 juta.", xp: 180,
    check: (m) => [m.realizedPnl >= 500_000_000, clamp01(m.realizedPnl / 500_000_000)] },
  { id: "DIVERSIFIED", label: "Portofolio tersebar", desc: "Pegang saham di 4 sektor berbeda sekaligus.", xp: 150,
    check: (m) => [m.heldSectors >= 4, clamp01(m.heldSectors / 4)] },
  { id: "FIVE_SECTORS", label: "Cuan 5 sektor", desc: "Raih profit dari 5 sektor berbeda.", xp: 260,
    check: (m) => [m.profitableSectors >= 5, clamp01(m.profitableSectors / 5)] },
  { id: "IPO_HUNTER", label: "Pemburu IPO", desc: "Dapatkan penjatahan di 2 IPO.", xp: 220,
    check: (m) => [m.ipoAllotments >= 2, clamp01(m.ipoAllotments / 2)] },
  { id: "PROFIT_5B", label: "Cuan Rp5 miliar", desc: "Kumpulkan total realized profit Rp5 miliar.", xp: 500,
    check: (m) => [m.realizedPnl >= 5_000_000_000, clamp01(m.realizedPnl / 5_000_000_000)] },
  { id: "CONTROLLER", label: "Jadi pengendali", desc: "Kuasai sebuah emiten sebagai pengendali.", xp: 400,
    check: (m) => [m.isController, m.isController ? 1 : 0] },
];

// Two distinct career MODES the player can freely switch between:
//  - TRADER: the mission-gated buy-side ladder (Retail → ... → Lead Underwriter)
//    where promotion is earned by proven trading performance.
//  - UNDERWRITER: a dedicated sell-side (investment banking) role. You step in
//    as an underwriter right away — no mission grind — and choose which IPOs to
//    mandate/kawal. It's a job with a fixed salary, not a performance ladder.
export type CareerMode = "TRADER" | "UNDERWRITER";

export const UNDERWRITER_MODE_SALARY = 4_000_000;

export interface CareerState {
  mode: CareerMode;
  rank: CareerRank;
  xp: number;
  certs: string[];
  salaryPerDay: number;
  mandates: string[]; // IPO symbols the player has mandated as underwriter
  missionsDone: string[]; // completed mission ids
  history: { at: string; text: string }[];
}

export function initialCareer(): CareerState {
  return {
    mode: "TRADER",
    rank: "RETAIL",
    xp: 0,
    certs: [],
    salaryPerDay: 0,
    mandates: [],
    missionsDone: [],
    history: [{ at: "", text: "Memulai sebagai investor ritel. Buktikan performa lewat misi trading, atau pindah ke mode Underwriter kapan saja." }],
  };
}

export function rankIndex(rank: CareerRank): number {
  return RANKS.findIndex((r) => r.id === rank);
}

// Highest rank the player currently qualifies for given XP + certs + missions.
export function rankForXp(xp: number, certs: string[], missionsDone: string[] = []): CareerRank {
  let best: CareerRank = "RETAIL";
  for (const r of RANKS) {
    const xpOk = xp >= r.xpRequired;
    const certOk = !r.certRequired || certs.includes(r.certRequired);
    const missionsOk = !r.missionsRequired || r.missionsRequired.every((m) => missionsDone.includes(m));
    if (xpOk && certOk && missionsOk) best = r.id;
    else break;
  }
  return best;
}

export function salaryForRank(rank: CareerRank): number {
  switch (rank) {
    case "RETAIL": return 0;
    case "TRAINEE": return 200_000;
    case "JUNIOR_ANALYST": return 500_000;
    case "ANALYST": return 1_200_000;
    case "ASSOCIATE": return 2_500_000;
    case "UNDERWRITER": return 5_000_000;
    case "LEAD_UNDERWRITER": return 9_000_000;
  }
}
