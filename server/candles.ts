import type { Candle } from "./types.js";

// Deterministic pseudo-random generator so every price path is reproducible
// on reset. This is a simulation — not real or predicted market data.
export function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1_664_525, state) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

export function hashSeed(symbol: string, salt: number): number {
  let hash = salt >>> 0;
  for (let index = 0; index < symbol.length; index += 1) {
    hash = (Math.imul(hash, 31) + symbol.charCodeAt(index)) >>> 0;
  }
  return hash >>> 0;
}

const DAY_MS = 86_400_000;

// Number of weekdays in (a, b] where a,b are day-start timestamps. O(1).
export function weekdaysBetween(aMs: number, bMs: number): number {
  if (bMs <= aMs) return 0;
  const aDay = Math.floor(aMs / DAY_MS);
  const bDay = Math.floor(bMs / DAY_MS);
  let count = 0;
  const fullWeeks = Math.floor((bDay - aDay) / 7);
  count += fullWeeks * 5;
  let cursor = aDay + fullWeeks * 7;
  while (cursor < bDay) {
    cursor += 1;
    // 1970-01-01 (day 0) was a Thursday -> (day+4)%7: 0=Sun,6=Sat
    const dow = ((cursor % 7) + 4) % 7;
    if (dow !== 0 && dow !== 6) count += 1;
  }
  return count;
}

// Precompute `count` weekday timestamps starting at (and including) startDayMs.
// O(count) instead of O(count^2) when building long series.
export function weekdayTimestamps(startDayMs: number, count: number): number[] {
  const out: number[] = [];
  let cursor = startDayMs;
  while (out.length < count) {
    const weekday = new Date(cursor).getUTCDay();
    if (weekday !== 0 && weekday !== 6) out.push(cursor);
    cursor += DAY_MS;
  }
  return out;
}

export interface DailySeries {
  candles: Candle[]; // one per weekday, index 0..N
  anchorIndex: number; // index whose close == reference
}

// Builds a continuous deterministic daily OHLC series covering `before` days
// of history plus `after` future days. The candle at `anchorIndex` closes
// exactly at `reference` so it can anchor the live simulation.
export function buildDailySeries(
  symbol: string,
  reference: number,
  before: number,
  after: number,
  anchorDayMs: number,
): DailySeries {
  const total = before + after + 1;
  const anchorIndex = before;
  const rng = makeRng(hashSeed(symbol, 0x9e3779b1));
  const raw: number[] = [];
  let price = 1;
  for (let index = 0; index < total; index += 1) {
    const drift = 0.0002;
    const shock = (rng() - 0.5) * 0.05;
    price = Math.max(0.05, price * (1 + drift + shock));
    raw.push(price);
  }
  const scale = reference / raw[anchorIndex];
  const startDayMs = firstWeekdayStart(anchorDayMs, before);
  const times = weekdayTimestamps(startDayMs, total);
  const candles: Candle[] = [];
  let previousClose = raw[0] * scale;
  for (let index = 0; index < total; index += 1) {
    const close = Math.max(1, Math.round(raw[index] * scale));
    const open = Math.max(1, Math.round(previousClose));
    const swing = Math.max(1, Math.round(close * (0.005 + rng() * 0.02)));
    const high = Math.max(open, close) + Math.round(rng() * swing);
    const low = Math.max(1, Math.min(open, close) - Math.round(rng() * swing));
    const volume = Math.round(500_000 + rng() * 5_000_000);
    candles.push({ time: Math.floor(times[index] / 1000), open, high, low, close, volume });
    previousClose = close;
  }
  return { candles, anchorIndex };
}

// Walk back `before` weekdays from the anchor day. O(before), done once.
function firstWeekdayStart(anchorDayMs: number, before: number): number {
  let cursor = anchorDayMs;
  let seen = 0;
  while (seen < before) {
    cursor -= DAY_MS;
    const weekday = new Date(cursor).getUTCDay();
    if (weekday !== 0 && weekday !== 6) seen += 1;
  }
  return cursor;
}

// Builds a full intraday session path from dayOpen to dayClose with noise.
export function buildIntraday(
  symbol: string,
  dayIndex: number,
  dayStartMs: number,
  dayOpen: number,
  dayClose: number,
  buckets: number,
  bucketMinutes: number,
): Candle[] {
  const rng = makeRng(hashSeed(symbol, (dayIndex * 2654435761) >>> 0));
  const candles: Candle[] = [];
  let previousClose = dayOpen;
  for (let index = 0; index < buckets; index += 1) {
    const isLast = index === buckets - 1;
    const progress = (index + 1) / buckets;
    const target = dayOpen + (dayClose - dayOpen) * progress;
    const noise = isLast ? 0 : (rng() - 0.5) * 0.008 * dayClose;
    const close = isLast ? dayClose : Math.max(1, Math.round(target + noise));
    const open = Math.max(1, Math.round(previousClose));
    const swing = Math.max(1, Math.round(close * (0.002 + rng() * 0.005)));
    const high = Math.max(open, close) + Math.round(rng() * swing);
    const low = Math.max(1, Math.min(open, close) - Math.round(rng() * swing));
    const volume = Math.round(20_000 + rng() * 300_000);
    const time = Math.floor((dayStartMs + index * bucketMinutes * 60_000) / 1000);
    candles.push({ time, open, high, low, close, volume });
    previousClose = close;
  }
  return candles;
}

export function aggregate(daily: Candle[], unit: "week" | "month"): Candle[] {
  const groups = new Map<string, Candle[]>();
  for (const candle of daily) {
    const date = new Date(candle.time * 1000);
    const key = unit === "week"
      ? `${date.getUTCFullYear()}-W${Math.floor(candle.time / (7 * 86_400))}`
      : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(candle);
    groups.set(key, bucket);
  }
  const result: Candle[] = [];
  for (const bucket of groups.values()) {
    result.push({
      time: bucket[0].time,
      open: bucket[0].open,
      close: bucket[bucket.length - 1].close,
      high: Math.max(...bucket.map((candle) => candle.high)),
      low: Math.min(...bucket.map((candle) => candle.low)),
      volume: bucket.reduce((sum, candle) => sum + candle.volume, 0),
    });
  }
  return result;
}
