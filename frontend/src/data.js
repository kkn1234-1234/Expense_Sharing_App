const user =
  typeof sessionStorage === "undefined"
    ? null
    : JSON.parse(sessionStorage.getItem("user"));
export const currencies =
  "INR USD EUR GBP JPY AUD CAD NZD CHF CNY SGD HKD MYR PHP IDR BRL MXN ZAR AED SAR NPR PKR BDT LKR THB KRW TRY NGN KES SEK NOK PLN".split(
    " ",
  );
export const currency = user?.currency || "INR";
export const zone = user?.zone || "Asia/Kolkata";
export const iso = (d) => d.toISOString().slice(0, 10);
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: zone });
export const date = (s) => new Date(s + "T12:00:00Z");
export const displayDate = (s) =>
  date(s).toLocaleDateString(undefined, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const shift = (s, n) => iso(new Date(+date(s) + 86400000 * n));
export const monthAt = (m, n) => {
  let d = date(m + "-01");
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d).slice(0, 7);
};
export const cat = [
  "Food & Dining",
  "Transport",
  "Shopping",
  "Bills",
  "Entertainment",
  "Health",
  "Housing",
  "Travel",
  "Other",
];
export const palette = [
  "#0b9985",
  "#6b7bed",
  "#ffa85b",
  "#bc86e8",
  "#f67787",
  "#60b4de",
  "#e3bc4c",
  "#658d75",
  "#8b98ab",
];
const formatter = new Intl.NumberFormat(
  currency === "INR" ? "en-IN" : undefined,
  {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  },
);
export const money = (n) => formatter.format(n);
export const sum = (rows) =>
  rows.reduce((v, r) => v + Math.round(r.amount * 100), 0) / 100;
export const signed = (r) => (r.kind === "Expense" ? -r.amount : r.amount);
export const balance = (rows) => sum(rows.map((r) => ({ amount: signed(r) })));
export async function api(path, method = "GET", body) {
  const session = JSON.parse(sessionStorage.getItem("user"));
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session?.token,
    },
    body: JSON.stringify(body),
  }).catch(() => {
    throw Error(
      "Cannot reach TabMates. Reconnect and check your records before retrying.",
    );
  });
  const raw = await res.text();
  if (res.status === 401) {
    sessionStorage.removeItem("user");
    location.reload();
    throw Error("Session expired");
  }
  if (!res.ok)
    throw Error(
      raw && !raw.startsWith("{") && raw.length < 180
        ? raw
        : "Request failed. Check your entries and the server.",
    );
  return raw ? JSON.parse(raw) : null;
}
