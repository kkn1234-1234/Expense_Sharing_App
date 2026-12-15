import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
} from "recharts";
import { Wallet, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { money, sum, monthAt, shift, date, palette, cat, today } from "./data";

export function Summary({ total, income, expense, accounts, transactions }) {
  return (
    <div className="summary">
      {[
        [
          Wallet,
          "Total balance",
          total,
          accounts + (accounts === 1 ? " account" : " accounts"),
          "teal",
        ],
        [ArrowDownLeft, "Income", income, "This month", "green"],
        [ArrowUpRight, "Expenses", expense, "This month", "red"],
      ].map(([Icon, label, value, detail, tone], i) => {
        const entries = transactions
          .filter((x) => !i || x.kind === (i === 1 ? "Income" : "Expense"))
          .slice()
          .reverse();
        const values = [0, ...entries.map((r) => r.amount)];
        const max = Math.max(...values, 1);
        return (
          <article key={label} className={"stat " + tone}>
            <div className="inline">
              <i>
                <Icon size={19} />
              </i>
              {label}
            </div>
            <strong>{money(value)}</strong>
            <small>
              {i
                ? entries.length +
                  (entries.length === 1 ? " transaction" : " transactions")
                : detail}
            </small>
            {i === 0 ? (
              <svg className="waves" viewBox="0 0 200 150">
                {Array.from({ length: 20 }, (_, k) => (
                  <path
                    key={k}
                    d={
                      "M -10 " +
                      (175 + k * 4) +
                      " C 90 " +
                      (70 + k * 7) +
                      " 90 " +
                      (180 - k * 5) +
                      " 210 " +
                      (-5 + k * 5)
                    }
                  />
                ))}
              </svg>
            ) : (
              <svg className="spark" viewBox="0 0 110 50">
                <defs>
                  <linearGradient id={tone} x2="0" y2="1">
                    <stop stopColor="currentColor" stopOpacity=".23" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {values.length > 1 && (
                  <>
                    <path
                      d={
                        "M" +
                        values
                          .map(
                            (v, j) =>
                              (j * 110) / (values.length - 1) +
                              "," +
                              (42 - (v / max) * 36),
                          )
                          .join(" L") +
                        " L110 50 H0Z"
                      }
                      fill={"url(#" + tone + ")"}
                    />
                    <polyline
                      points={values
                        .map(
                          (v, j) =>
                            (j * 110) / (values.length - 1) +
                            "," +
                            (42 - (v / max) * 36),
                        )
                        .join(" ")}
                      stroke="currentColor"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      fill="none"
                    />
                  </>
                )}
              </svg>
            )}
          </article>
        );
      })}
    </div>
  );
}
export function Charts({ month, expenses, history }) {
  const [period, change] = useState("Daily");
  const count = today().startsWith(month)
    ? Number(today().slice(-2))
    : Number(shift(monthAt(month, 1) + "-01", -1).slice(-2));
  const daily = period === "Daily";
  const series = Array.from({ length: daily ? count : 6 }, (_, i) => {
    let key = daily ? shift(month + "-01", i) : monthAt(month, i - 5);
    return {
      label: daily
        ? String(i + 1)
        : date(key + "-01").toLocaleString(undefined, {
            timeZone: "UTC",
            month: "short",
          }),
      Expenses: sum(history.filter((x) => x.date.startsWith(key))),
    };
  });
  const groups = cat
    .map((name, i) => ({
      name,
      value: sum(expenses.filter((x) => x.category === name)),
      fill: palette[i],
    }))
    .filter((x) => x.value)
    .sort((a, b) => b.value - a.value);
  return (
    <div className="split">
      <article>
        <header>
          <h2>Spending overview</h2>
          <select
            aria-label="Chart interval"
            value={period}
            onChange={(e) => change(e.target.value)}
          >
            <option>Daily</option>
            <option>Monthly</option>
          </select>
        </header>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={series}
              margin={{ left: 0, right: 12, top: 10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="fade" x2="0" y2="1">
                  <stop stopColor="#17b49b" stopOpacity=".32" />
                  <stop offset="1" stopColor="#17b49b" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="#e1e6ec"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={daily ? Math.max(0, Math.floor(count / 6)) : 0}
                dy={7}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={54}
                tickFormatter={(n) =>
                  n >= 1000 ? money(n / 1000) + "k" : money(n)
                }
              />
              <Tooltip
                formatter={money}
                labelFormatter={(x) =>
                  daily
                    ? x +
                      " " +
                      date(month + "-01").toLocaleString(undefined, {
                        timeZone: "UTC",
                        month: "long",
                      })
                    : x
                }
              />
              <Area
                type="monotone"
                dataKey="Expenses"
                strokeWidth={3}
                stroke="#079982"
                fill="url(#fade)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </article>
      <article>
        <header>
          <h2>Expenses by category</h2>
        </header>
        {groups.length ? (
          <div className="breakdown">
            <div className="pie">
              <PieChart width={168} height={168}>
                <Pie
                  data={groups}
                  dataKey="value"
                  innerRadius={61}
                  outerRadius={82}
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive={false}
                />
              </PieChart>
              <div>
                <small>Total</small>
                <b>{money(sum(expenses))}</b>
              </div>
            </div>
            <div className="legend">
              {groups.map((g) => (
                <div key={g.name}>
                  <span style={{ background: g.fill }} />
                  {g.name}
                  <b title={money(g.value)}>
                    {Math.round((g.value / sum(expenses)) * 100)}%
                  </b>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p>No expenses this month.</p>
        )}
      </article>
    </div>
  );
}
