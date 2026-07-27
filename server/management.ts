// Controller "manager game" model. When the user owns > 50% of a company they
// become the Pengendali and can run it: invest in operations, hire, expand,
// pay dividends, do buybacks, negotiate with the old controller, etc. Actions
// cost cash and change fundamentals (revenue, profit, PER/PBV, dividend) over
// simulated quarters — feeding back into the stock's fair value. Educational
// and fictional.

export interface CompanyOps {
  symbol: string;
  cashOnHand: number;       // company treasury (separate from user cash)
  revenue: number;          // annualised, IDR
  netMargin: number;        // %
  machines: number;         // operational capacity units
  employees: number;
  capacityUtil: number;     // %
  esg: number;              // 0-100 reputation/ESG score
  quarter: number;          // quarters elapsed under user control
  lastAction: string;
}

export type MgmtActionId =
  | "ADD_MACHINE" | "HIRE" | "MARKETING" | "RND" | "EXPAND_PLANT"
  | "BUYBACK" | "DECLARE_DIVIDEND" | "ISSUE_BONDS" | "IMPROVE_ESG";

export interface MgmtAction {
  id: MgmtActionId;
  label: string;
  desc: string;
  cost: number;            // paid from company treasury (or user if noted)
  category: "OPERATIONS" | "CAPITAL" | "GOVERNANCE";
}

export const MGMT_ACTIONS: MgmtAction[] = [
  { id: "ADD_MACHINE", label: "Add production machine", desc: "Raise capacity; lifts revenue if utilization is high.", cost: 25_000_000_000, category: "OPERATIONS" },
  { id: "HIRE", label: "Hire operators", desc: "More staff to run capacity; small revenue lift, margin cost.", cost: 8_000_000_000, category: "OPERATIONS" },
  { id: "MARKETING", label: "Marketing campaign", desc: "Boost demand and capacity utilization for a few quarters.", cost: 15_000_000_000, category: "OPERATIONS" },
  { id: "RND", label: "R&D program", desc: "Improve net margin over time.", cost: 20_000_000_000, category: "OPERATIONS" },
  { id: "EXPAND_PLANT", label: "Build new plant", desc: "Large capacity + revenue step-up; heavy capex.", cost: 120_000_000_000, category: "OPERATIONS" },
  { id: "BUYBACK", label: "Share buyback", desc: "Company buys back stock — supports price, reduces float.", cost: 50_000_000_000, category: "CAPITAL" },
  { id: "DECLARE_DIVIDEND", label: "Declare special dividend", desc: "Distribute treasury cash to shareholders (incl. you).", cost: 0, category: "CAPITAL" },
  { id: "ISSUE_BONDS", label: "Issue corporate bonds", desc: "Raise treasury cash (adds leverage).", cost: 0, category: "CAPITAL" },
  { id: "IMPROVE_ESG", label: "Sustainability program", desc: "Raise ESG score and investor appeal.", cost: 12_000_000_000, category: "GOVERNANCE" },
];

export function initialOps(symbol: string, marketCap: number): CompanyOps {
  const revenue = Math.round(marketCap * (0.35 + (hash(symbol) % 40) / 100)); // 0.35x-0.75x mcap
  return {
    symbol,
    cashOnHand: Math.round(marketCap * 0.08),
    revenue,
    netMargin: 6 + (hash(symbol) % 14), // 6-20%
    machines: 8 + (hash(symbol) % 20),
    employees: 500 + (hash(symbol) % 4000),
    capacityUtil: 60 + (hash(symbol) % 30),
    esg: 40 + (hash(symbol) % 40),
    quarter: 0,
    lastAction: "Baru mengambil alih pengendalian",
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
