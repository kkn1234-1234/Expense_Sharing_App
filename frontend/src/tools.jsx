import { Share } from "./mobile";
import React, { useState } from "react";
import {
  Copy,
  Plus,
  X,
  ArrowRight,
  CalendarDays,
  Users,
  TrendingUp,
  Wallet,
  Calculator,
} from "lucide-react";
import {
  money,
  date,
  shift,
  monthAt,
  today,
  sum,
  balance,
  currency,
  currencies,
  displayDate,
} from "./data";
import { divide, projection, increases, days } from "./planning";
import { Modal } from "./Modal";

function Amount({ label, value, set, placeholder = "0.00", step = ".01" }) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step={step}
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
const valid = (n) =>
  Number.isFinite(+n) &&
  +n >= 0 &&
  +n < 1e12 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 0.0001;
export function Split({ record, accounts }) {
  const [amount, setAmount] = useState(""),
    [what, name] = useState("Shared meal"),
    [people, setPeople] = useState([
      { name: "You", weight: 1 },
      { name: "", weight: 1 },
    ]),
    [copied, copy] = useState("");
  const shares = valid(amount)
    ? divide(
        +amount,
        people.map((p) => +p.weight),
      )
    : [];
  const names = people.map((p, i) => p.name.trim() || "Person " + (i + 1));
  const summary = [
    what + " · " + money(+amount) + " " + currency,
    ...names.map((n, i) => n + " — " + money(shares[i] || 0)),
  ].join("\n");
  function update(i, patch) {
    setPeople(people.map((p, j) => (i === j ? { ...p, ...patch } : p)));
  }
  return (
    <div className="tool" onChange={() => copy("")}>
      <label>
        What did you share?
        <input
          value={what}
          maxLength={90}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      <Amount
        label={"Bill total (" + currency + ")"}
        value={amount}
        set={setAmount}
      />
      <p>
        Give everyone 1 share for an equal split. Use 2 for a double portion.
        The first row is yours.
      </p>
      <div className="person">
        <b>Person</b>
        <b>Shares</b>
        <b>Owes</b>
      </div>
      {people.map((p, i) => (
        <div className="person" key={i}>
          <input
            aria-label={"Person " + (i + 1)}
            placeholder={"Person " + (i + 1)}
            maxLength={30}
            value={p.name}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <input
            aria-label={"Shares " + (i + 1)}
            type="number"
            min="1"
            max="100"
            value={p.weight}
            onChange={(e) => update(i, { weight: e.target.value })}
          />
          <strong>{shares.length ? money(shares[i]) : "—"}</strong>
          {i > 0 && people.length > 2 && (
            <button
              aria-label={"Remove " + names[i]}
              onClick={() => {
                copy("");
                setPeople(people.filter((_, j) => i !== j));
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {people.length < 20 && (
        <button
          className="link"
          onClick={() => {
            copy("");
            setPeople([...people, { name: "", weight: 1 }]);
          }}
        >
          <Plus size={16} />
          Add person
        </button>
      )}
      {!!amount && !shares.length && (
        <small>
          Enter a positive bill with up to two decimals and 1–100 whole shares
          per person.
        </small>
      )}
      {shares.length > 0 && (
        <>
          <button
            className="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(summary);
                copy("Copied");
              } catch {
                copy("manual");
              }
            }}
          >
            <Copy size={16} />
            {copied === "Copied" ? "Copied" : "Copy breakdown"}
          </button>
          <Share text={summary}>Share breakdown</Share>
          {copied === "manual" && (
            <textarea
              readOnly
              value={summary}
              onFocus={(e) => e.target.select()}
            />
          )}
          {accounts.length ? (
            <button
              className="primary"
              disabled={!shares[0]}
              onClick={() =>
                record({
                  kind: "Expense",
                  date: today(),
                  label: what.trim() || "Shared expense",
                  amount: shares[0],
                })
              }
            >
              Review my share · {money(shares[0])}
            </button>
          ) : (
            <small>Add an account to record your share.</small>
          )}
          <small>
            Only your share can be saved. Copy the breakdown before closing to
            keep everyone’s amounts.
          </small>
        </>
      )}
    </div>
  );
}
export function Planner({ accounts, ledger, reminders }) {
  const start = today(),
    [end, setEnd] = useState(shift(start, 14)),
    [buffer, reserve] = useState(""),
    [cost, spend] = useState("");
  const cash = balance([...accounts, ...ledger.filter((r) => r.date <= start)]);
  const ok =
    end > start && end <= shift(start, 366) && valid(buffer) && valid(cost);
  const plan = ok && projection(cash, reminders, start, end, +buffer, +cost);
  return (
    <div className="tool">
      <div className="pair">
        Available today <b>{money(cash)}</b>
      </div>
      <label>
        Next payday
        <input
          type="date"
          value={end}
          min={shift(start, 1)}
          max={shift(start, 366)}
          onChange={(e) => setEnd(e.target.value)}
        />
      </label>
      <Amount label="Keep untouched" value={buffer} set={reserve} />
      <Amount label="What if I buy something today?" value={cost} set={spend} />
      {ok ? (
        <>
          <output className="result">
            <small>
              {plan.remaining < 0
                ? "Shortfall before payday"
                : "Daily amount until payday"}
            </small>
            <strong>
              {money(plan.remaining < 0 ? -plan.remaining : plan.daily)}
            </strong>
            <span>
              {plan.duration} days · {money(plan.remaining)} after bills,
              reserve and purchase
            </span>
            {+cost > 0 && (
              <small>
                Without the purchase ·{" "}
                {money(
                  projection(cash, reminders, start, end, +buffer, 0).daily,
                )}{" "}
                per day
              </small>
            )}
          </output>
          <details>
            <summary>
              {plan.pending.length} bill payments · {money(sum(plan.pending))}
            </summary>
            {plan.pending.map((r) => (
              <p className="pair" key={r.id + r.date}>
                {r.label} · {displayDate(r.date)} <b>{money(r.amount)}</b>
              </p>
            ))}
          </details>
        </>
      ) : (
        <p>
          Pick a payday within the next year and enter nonnegative amounts with
          up to two decimals.
        </p>
      )}
      <small>
        Estimate only. Includes all unpaid repeats before payday, including
        overdue bills. Excludes future transactions. Nothing is recorded.
      </small>
    </div>
  );
}
export function Converter({ apply }) {
  const options = currencies.filter((c) => c !== currency);
  const [source, choose] = useState(currency === "USD" ? "EUR" : "USD"),
    [amount, input] = useState(""),
    [rate, change] = useState("");
  const [hint, note] = useState("");
  const manual = React.useRef(false);
  React.useEffect(() => {
    let live = true;
    const ctrl = new AbortController();
    manual.current = false;
    note("Looking up the latest reference rate…");
    const timeout = setTimeout(() => ctrl.abort(), 7000);
    fetch(
      "https://api.frankfurter.dev/v2/rates?base=" +
        source +
        "&quotes=" +
        currency,
      { signal: ctrl.signal, referrerPolicy: "no-referrer" },
    )
      .then((r) => r.json())
      .then((data) => {
        const found = data.find(
          (x) => x.base === source && x.quote === currency && x.rate > 0,
        );
        if (!found) throw Error();
        if (live && !manual.current) {
          change(String(found.rate));
          note("Frankfurter reference rate · " + found.date);
        }
      })
      .catch(() => {
        if (live && !manual.current)
          note("Rate unavailable. Enter the rate on your receipt.");
      });
    return () => {
      live = false;
      ctrl.abort();
      clearTimeout(timeout);
    };
  }, [source]);
  const result = Math.round(Number(amount) * Number(rate) * 100) / 100;
  return (
    <div className="tool">
      <label>
        Receipt currency
        <select
          value={source}
          onChange={(e) => {
            choose(e.target.value);
            change("");
          }}
        >
          {options.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <Amount
        label={"Receipt amount in " + source}
        value={amount}
        set={input}
      />
      <Amount
        label={"1 " + source + " equals how many " + currency + "?"}
        value={rate}
        set={(v) => {
          manual.current = true;
          change(v);
          note("Manual rate");
        }}
        step="any"
      />
      <small>
        {hint} · You can override the rate. Only the converted amount is saved.
      </small>
      <button
        type="button"
        className="outline"
        disabled={!valid(amount) || !valid(result) || result <= 0}
        onClick={() => apply(result)}
      >
        Use {money(result || 0)}
      </button>
    </div>
  );
}
export function Calendar({ month, expenses, editor }) {
  const start = month + "-01",
    end = monthAt(month, 1) + "-01";
  const [selected, select] = useState(expenses[0]?.date || start);
  const list = Array.from({ length: days(start, end) }, (_, i) =>
    shift(start, i),
  );
  const totals = list.map((d) => sum(expenses.filter((r) => r.date === d)));
  const peak = Math.max(...totals, 1);
  const selectedRows = expenses.filter((x) => x.date === selected);
  return (
    <article>
      <header>
        <h2>Spending calendar</h2>
        <CalendarDays size={20} />
      </header>
      <div className="calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {list.map((d, i) => (
          <button
            key={d}
            aria-pressed={selected === d}
            aria-label={displayDate(d) + " " + money(totals[i])}
            style={{
              gridColumn: i === 0 ? date(start).getUTCDay() || 7 : undefined,
              background: totals[i]
                ? "rgba(19,162,135," + (0.12 + (0.45 * totals[i]) / peak) + ")"
                : "#f3f5f4",
            }}
            onClick={() => select(d)}
          >
            {i + 1}
            {totals[i] > 0 && <span>•</span>}
          </button>
        ))}
      </div>
      <small>Darker days have higher expenses. Select a day for details.</small>
      <p className="pair">
        {displayDate(selected)} <b>{money(sum(selectedRows))}</b>
      </p>
      {selectedRows.map((r) => (
        <button className="pair line" onClick={() => editor(r)} key={r.id}>
          {r.label}
          <b>{money(r.amount)}</b>
        </button>
      ))}
      {!selectedRows.length && <p>No expenses recorded.</p>}
    </article>
  );
}
export function Watch({ history, editor }) {
  const changes = increases(history.filter((x) => x.date <= today()));
  return (
    <article>
      <header>
        <h2>Price watch</h2>
        <TrendingUp size={20} />
      </header>
      <p>
        Compare the latest matching charges on the same account, about a week,
        month or year apart.
      </p>
      {changes.map(({ last, previous }) => (
        <button
          className="line pair"
          key={last.id}
          onClick={() => editor(last)}
        >
          <span>
            {last.label}
            <small>
              {displayDate(previous.date)} · {money(previous.amount)} →{" "}
              {displayDate(last.date)} · {money(last.amount)}
            </small>
          </span>
          <b>+{money(last.amount - previous.amount)}</b>
        </button>
      ))}
      {!changes.length && <p>No increases found in repeating expenses.</p>}
    </article>
  );
}
export function GoalPace({ goal }) {
  const count = days(today(), goal.date);
  if (goal.saved >= goal.amount) return <small>Goal reached</small>;
  return (
    <div className="pace">
      {displayDate(goal.date)} ·{" "}
      {count < 0
        ? "Target date passed"
        : money(
            Math.ceil(
              ((goal.amount - goal.saved) * 100) /
                Math.max(1, Math.ceil(count / 7)),
            ) / 100,
          ) + " per week to reach your goal"}
    </div>
  );
}
export function QuickTools({ accounts, ledger, reminders, editor, go }) {
  const [tool, choose] = useState("");
  const close = () => choose("");
  return (
    <>
      <div className="quick">
        <button onClick={() => go("Groups")}>
          <Users />
          Shared groups
        </button>
        <button onClick={() => choose("Split a bill")}>
          <Calculator />
          Split a bill
        </button>
        <button onClick={() => choose("Plan to payday")}>
          <Wallet />
          Plan to payday
        </button>
        <button onClick={() => go("Reports")}>
          <CalendarDays />
          Spending calendar
        </button>
      </div>
      {tool && (
        <Modal title={tool} close={close}>
          {tool === "Split a bill" ? (
            <Split
              accounts={accounts}
              record={(r) => {
                close();
                editor(r);
              }}
            />
          ) : (
            <Planner {...{ accounts, ledger, reminders }} />
          )}
        </Modal>
      )}
    </>
  );
}
