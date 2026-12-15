import { date, shift, monthAt, sum } from "./data.js";

// Largest remainders allocate every cent, even for non-divisible bills.
export function divide(amount, weights) {
  const cents = Math.round(amount * 100),
    total = weights.reduce((a, b) => a + b, 0);
  if (
    !Number.isSafeInteger(cents) ||
    cents <= 0 ||
    cents > 1e14 ||
    !weights.length ||
    weights.some((n) => !Number.isInteger(n) || n < 1 || n > 100)
  )
    return [];
  const portions = weights.map((w, i) => ({ i, raw: cents * (w / total) }));
  const result = portions.map((p) => Math.floor(p.raw));
  const extra = cents - result.reduce((a, b) => a + b, 0);
  portions.sort((a, b) => b.raw - result[b.i] - (a.raw - result[a.i]));
  for (const p of portions.slice(0, extra)) result[p.i]++;
  return result.map((n) => n / 100);
}
export const days = (a, b) => Math.round((date(b) - date(a)) / 86400000);
export function upcoming(bills, end) {
  const result = [];
  for (const r of bills) {
    let day = r.date;
    const anchor = r.anchor || Number(day.slice(-2));
    while (day < end) {
      result.push({ ...r, date: day });
      if (r.cadence === "Weekly") day = shift(day, 7);
      else {
        const next = monthAt(day.slice(0, 7), r.cadence === "Monthly" ? 1 : 12);
        day = [
          next + "-" + String(anchor).padStart(2, "0"),
          shift(monthAt(next, 1) + "-01", -1),
        ].sort()[0];
      }
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}
export function projection(cash, bills, start, end, buffer, purchase) {
  const pending = upcoming(bills, end);
  const duration = days(start, end);
  const remaining =
    Math.round(cash * 100) -
    Math.round(sum(pending) * 100) -
    Math.round(buffer * 100) -
    Math.round(purchase * 100);
  return {
    pending,
    duration,
    remaining: remaining / 100,
    daily: Math.max(0, Math.floor(remaining / duration)) / 100,
  };
}
export function increases(history) {
  const groups = new Map();
  for (const x of history) {
    const key = JSON.stringify([
      x.label.trim().toLowerCase(),
      x.category,
      x.account,
    ]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(x);
  }
  return [...groups.values()].flatMap((list) => {
    const [last, previous] = list.sort((a, b) => b.date.localeCompare(a.date));
    if (!previous || last.amount <= previous.amount) return [];
    const gap = days(previous.date, last.date);
    if (!(
      (gap >= 6 && gap <= 8) ||
      (gap >= 26 && gap <= 35) ||
      (gap >= 360 && gap <= 370)
    ))
      return [];
    return [{ last, previous }];
  });
}
