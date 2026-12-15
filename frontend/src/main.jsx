import Groups from "./Groups";
import { UsersRound } from "lucide-react";
import Brand from "./Brand";
import { QuickTools, Calendar, Watch, GoalPace } from "./tools";
import { currency, displayDate } from "./data";

import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Wallet,
  CalendarClock,
  Target,
  ChartNoAxesCombined,
  Plus,
  CalendarDays,
  Bell,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Utensils,
  Car,
  ShoppingBag,
  Zap,
  Tv,
  HeartPulse,
  House,
  Plane,
  Tag,
  Banknote,
  Menu,
  LogOut,
  Download,
  CalendarPlus,
  Pencil,
  Shield,
  Printer,
  X,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./refine.css";
import "./mobile.css";
import { Connection, Install, PhoneNav } from "./mobile";
import { Summary, Charts } from "./charts";
import { Login, Editor } from "./forms";
import {
  money,
  monthAt,
  today,
  date,
  shift,
  sum,
  balance,
  cat,
  palette,
  api,
} from "./data";

const menu = {
  Dashboard: LayoutDashboard,
  Groups: UsersRound,
  Transactions: ArrowLeftRight,
  Budgets: ChartPie,
  Accounts: Wallet,
  Recurring: CalendarClock,
  Goals: Target,
  Reports: ChartNoAxesCombined,
};
const kinds = {
  Budgets: "Budget",
  Accounts: "Account",
  Recurring: "Reminder",
  Goals: "Goal",
};
const user = JSON.parse(sessionStorage.getItem("user"));
if (user?.admin) menu.Admin = Shield;
function Badge({ category }) {
  const k = cat.indexOf(category),
    color = palette[k] || "#079982",
    Icon =
      [Utensils, Car, ShoppingBag, Zap, Tv, HeartPulse, House, Plane, Tag][k] ||
      Banknote;
  return (
    <i style={{ color, background: color + "18" }}>
      <Icon size={18} />
    </i>
  );
}
function calendar(r) {
  const start = r.date.replaceAll("-", "");
  return (
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: r.label,
      dates: start + "/" + shift(r.date, 1).replaceAll("-", ""),
      recur: "RRULE:FREQ=" + r.cadence.toUpperCase(),
    })
  );
}
function exportRows(rows, account, month) {
  const quote = (x) =>
    '"' +
    String(x)
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const csv = [
    ["Date", "Type", "Description", "Account", "Category", currency],
    ...rows.map((r) => [
      r.date,
      r.kind,
      r.label,
      account(r),
      r.category,
      r.amount,
    ]),
  ]
    .map((a) => a.map(quote).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.download = "tabmates-" + month + ".csv";
  link.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function App() {
  const [, tick] = useState(0);
  const [groups, setGroups] = useState([]);
  const [groupError, groupErr] = useState("");
  const loadGroups = React.useCallback(async () => {
    try {
      setGroups(await api("groups"));
      groupErr("");
    } catch (e) {
      groupErr(e.message);
    }
  }, []);
  useEffect(() => {
    loadGroups();
    const id = setInterval(() => {
      if (!document.hidden) loadGroups();
    }, 20000);
    return () => clearInterval(id);
  }, [loadGroups]);
  const notices = groups.reduce((n, g) => n + Number(g.notices), 0);
  const [loaded, ready] = useState(false);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState("Dashboard"),
    [month, setMonth] = useState(today().slice(0, 7));
  const [edit, open] = useState(null),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [mobile, show] = useState(false);
  const [filter, setFilter] = useState({}),
    [stats, setStats] = useState(null);
  const home = page === "Dashboard",
    report = page === "Reports",
    kind = kinds[page];
  const all = (k) => rows.filter((x) => x.kind === k);
  const accounts = all("Account"),
    account = (r) => accounts.find((a) => a.id === r.account)?.label;
  const ledger = rows
    .filter((x) => ["Income", "Expense"].includes(x.kind))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const tx = ledger.filter((x) => x.date.startsWith(month)),
    expenses = tx.filter((x) => x.kind === "Expense");
  const reminders = all("Reminder").sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const due = reminders.filter((x) => x.date <= shift(today(), 7));
  const budgets = all("Budget").filter((x) => x.date.startsWith(month));
  const visible = home
    ? tx.slice(0, 5)
    : tx.filter((x) =>
        Object.entries(filter).every(
          ([k, v]) =>
            !v ||
            (k === "label"
              ? x.label.toLowerCase().includes(v.toLowerCase())
              : x[k] === v),
        ),
      );
  const income = sum(tx.filter((x) => x.kind === "Income")),
    expense = sum(expenses);
  const total = balance([
    ...accounts,
    ...ledger.filter((x) => x.date.slice(0, 7) <= month),
  ]);
  function go(p) {
    if (p !== page) history.pushState({ tab: p }, "", location.pathname);
    setPage(p);
    show(false);
    setFilter({});
    err("");
    window.scrollTo(0, 0);
  }
  function editor(r) {
    err("");
    open(r);
  }
  function add(k) {
    editor({
      kind:
        !accounts.length && ["Expense", "Reminder"].includes(k) ? "Account" : k,
    });
  }
  useEffect(() => {
    if (user) {
      api("items")
        .then((items) => {
          setRows(items);
          ready(true);
        })
        .catch((e) => err(e.message));
      if (user.admin)
        api("auth/stats")
          .then(setStats)
          .catch((e) => err(e.message));
    }
    const esc = (e) => {
      if (e.key === "Escape") show(false);
    };
    function back(event) {
      show(false);
      open(null);
      setFilter({});
      err("");
      setPage(
        Object.hasOwn(menu, event.state?.tab) ? event.state.tab : "Dashboard",
      );
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", esc);
    const timer = setInterval(() => tick((t) => t + 1), 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  async function save(r, action) {
    if (
      !action &&
      ["Income", "Expense"].includes(r.kind) &&
      ledger.some(
        (x) =>
          x.id !== r.id &&
          x.kind === r.kind &&
          x.account === r.account &&
          x.date === r.date &&
          x.amount === r.amount &&
          x.label.trim().toLowerCase() === r.label.trim().toLowerCase(),
      )
    ) {
      if (
        !confirm(
          "A matching entry already exists on this date for the same amount and account. Save another one?",
        )
      )
        return;
    }
    wait(true);
    err("");
    try {
      await api(
        "items" +
          (r.id ? "/" + r.id : "") +
          (action === "pay" ? "/pay?version=" + r.version : ""),
        action === "delete"
          ? "DELETE"
          : action === "pay" || !r.id
            ? "POST"
            : "PUT",
        action ? undefined : r,
      );
      open(null);
      setRows(await api("items"));
      if (!action && ["Expense", "Income", "Budget"].includes(r.kind))
        setMonth(r.date.slice(0, 7));
      open(null);
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  function heading(title, to) {
    return (
      <header>
        <h2>{title}</h2>
        {home && (
          <button className="link" onClick={() => go(to)}>
            View all <ArrowRight size={15} />
          </button>
        )}
      </header>
    );
  }
  function progress(r) {
    const used =
      r.kind === "Goal"
        ? r.saved
        : sum(expenses.filter((x) => x.category === r.category));
    const percent = (used / r.amount) * 100;
    return (
      <button className="progress" key={r.id} onClick={() => editor(r)}>
        <div className="inline">
          <Badge category={r.category} />
          <b>{r.label}</b>
          <span className={percent > 100 ? "danger" : ""}>
            {money(used)} <small>/ {money(r.amount)}</small>
          </span>
        </div>
        <div className="track">
          <div
            style={{
              width: Math.min(100, percent) + "%",
              background:
                percent > 100
                  ? "#ee5656"
                  : palette[cat.indexOf(r.category)] || "#0b9985",
            }}
          />
        </div>
        {r.kind === "Goal" && r.date && <GoalPace goal={r} />}
        {!home && (
          <small>
            {money(Math.abs(r.amount - used))}{" "}
            {percent > 100 ? "over budget" : "remaining"}
          </small>
        )}
      </button>
    );
  }
  const addKind = kind || "Expense";
  const buttonLabel =
    !accounts.length && ["Expense", "Reminder"].includes(addKind)
      ? "account"
      : kind?.toLowerCase() || "transaction";
  return (
    <>
      <aside className={mobile ? "open" : ""}>
        <div className="brand">
          <Brand />
          <button
            className="mobile"
            aria-label="Close menu"
            onClick={() => show(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {Object.entries(menu).map(([p, Icon]) => (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              className={page === p ? "active" : ""}
              onClick={() => go(p)}
            >
              <Icon size={20} />
              {p}
              {p === "Groups" && notices > 0 && <em>{notices}</em>}
              {p === "Recurring" && due.length > 0 && <em>{due.length}</em>}
            </button>
          ))}
        </nav>
        <Install />
        <div className="profile">
          <i>{user.name[0].toUpperCase()}</i>
          <div>
            <b>{user.name}</b>
            <small>{user.email}</small>
            <small>
              {currency} · {user.zone || "Asia/Kolkata"}
            </small>
          </div>
        </div>
        <button
          className="session"
          onClick={() => {
            sessionStorage.removeItem("user");
            location.reload();
          }}
        >
          <LogOut size={18} /> Sign out
        </button>
      </aside>
      {mobile && <div className="veil" onClick={() => show(false)} />}
      <main>
        <div className="top">
          <button
            className="mobile"
            aria-expanded={mobile}
            aria-label="Menu"
            onClick={() => show(true)}
          >
            <Menu />
          </button>
          <h1>{page}</h1>
          {(!kind || kind === "Budget") &&
            page !== "Admin" &&
            page !== "Groups" && (
              <div className="month">
                <button
                  aria-label="Previous month"
                  onClick={() => {
                    setFilter({});
                    setMonth(monthAt(month, -1));
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <CalendarDays size={17} />
                {date(month + "-01").toLocaleString(undefined, {
                  timeZone: "UTC",
                  month: "long",
                  year: "numeric",
                })}
                <button
                  aria-label="Next month"
                  onClick={() => {
                    setFilter({});
                    setMonth(monthAt(month, 1));
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          <button
            className="bell"
            aria-label="Upcoming reminders"
            onClick={() => go("Recurring")}
          >
            <Bell size={20} />
            {!!due.length && <span />}
          </button>
          {page !== "Admin" && page !== "Groups" && (
            <button
              className="primary"
              disabled={!loaded}
              onClick={() => add(addKind)}
            >
              <Plus size={18} />
              Add {buttonLabel}
            </button>
          )}
        </div>
        {page === "Groups" && (
          <Groups groups={groups} refresh={loadGroups} loadError={groupError} />
        )}
        {home && notices > 0 && (
          <button className="groupAlert" onClick={() => go("Groups")}>
            {notices} group {notices === 1 ? "update" : "updates"} · Review
            reminders and payments <ArrowRight size={16} />
          </button>
        )}
        {!edit && error && <article className="danger">{error}</article>}
        {home && loaded && !accounts.length && (
          <article className="start">
            <div>
              <small>GETTING STARTED</small>
              <h2>Welcome, {user.name.split(" ")[0]}.</h2>
              <p>
                Start with cash or a bank account. Enter the balance you have
                today in {currency}. No bank login needed.
              </p>
              <button className="primary" onClick={() => add("Account")}>
                Set up my first account <ArrowRight size={17} />
              </button>
            </div>
          </article>
        )}
        {home && loaded && (
          <QuickTools {...{ accounts, ledger, reminders, go, editor }} />
        )}
        {home && !accounts.length && loaded && (
          <article className="steps">
            <h2>How TabMates works</h2>
            <p>
              <b>1 · Add an account</b> Give it a name you recognise, like Cash
              or Checking.
            </p>
            <p>
              <b>2 · Record a purchase</b> Add the amount, category and account
              you used.
            </p>
            <p>
              <b>3 · Set a limit</b> Pick a category to track against a monthly
              budget.
            </p>
          </article>
        )}
        {((home && accounts.length > 0) || report) && (
          <>
            <Summary
              {...{
                total,
                income,
                expense,
                transactions: tx,
                accounts: accounts.length,
              }}
            />
            <Charts
              month={month}
              expenses={expenses}
              history={all("Expense")}
            />
          </>
        )}
        {report && (
          <article>
            <header>
              <h2>Monthly report · {month}</h2>
              <button onClick={() => window.print()}>
                <Printer size={17} />
                Print
              </button>
            </header>
            <p>
              Net income {money(income - expense)} · Savings rate{" "}
              {income
                ? Math.round((100 * (income - expense)) / income) + "%"
                : "—"}
            </p>
            <p>
              Current balance after bills due through the next 7 days (one
              payment per reminder, including overdue){" "}
              {money(
                balance([
                  ...accounts,
                  ...ledger.filter((x) => x.date <= today()),
                ]) - sum(due),
              )}
            </p>
            {cat
              .filter((c) => expenses.some((x) => x.category === c))
              .map((c) => (
                <p key={c}>
                  {c} · {money(sum(expenses.filter((x) => x.category === c)))}
                </p>
              ))}
          </article>
        )}
        {report && (
          <div className="split">
            <Calendar key={month} {...{ month, expenses, editor }} />
            <Watch history={all("Expense")} editor={editor} />
          </div>
        )}
        {((home && accounts.length > 0) ||
          report ||
          page === "Transactions") && (
          <div className={home ? "split" : ""}>
            <article>
              {heading(
                home ? "Recent transactions" : "Transactions",
                "Transactions",
              )}
              {!home && (
                <div className="filters">
                  <input
                    placeholder="Search transactions"
                    value={filter.label || ""}
                    onChange={(e) =>
                      setFilter({ ...filter, label: e.target.value })
                    }
                  />
                  {["account", "kind", "category"].map((k) => (
                    <select
                      key={k}
                      aria-label={k}
                      value={filter[k] || ""}
                      onChange={(e) =>
                        setFilter({ ...filter, [k]: e.target.value })
                      }
                    >
                      <option value="">
                        All{" "}
                        {
                          {
                            account: "accounts",
                            kind: "types",
                            category: "categories",
                          }[k]
                        }
                      </option>
                      {[...new Set(tx.map((x) => x[k]))].map((v) => (
                        <option key={v} value={v}>
                          {k === "account" ? account({ account: v }) : v}
                        </option>
                      ))}
                    </select>
                  ))}
                  <button
                    className="link"
                    onClick={() => exportRows(visible, account, month)}
                  >
                    <Download size={17} />
                    Export CSV
                  </button>
                </div>
              )}
              {visible.map((x) => (
                <button key={x.id} className="entry" onClick={() => editor(x)}>
                  <Badge category={x.category} />
                  <div>
                    <b>{x.label}</b>
                    <small>{x.category}</small>
                  </div>
                  <span>{account(x)}</span>
                  <small>
                    {date(x.date).toLocaleString(undefined, {
                      timeZone: "UTC",
                      day: "numeric",
                      month: "short",
                    })}
                  </small>
                  <b className={x.kind === "Income" ? "link" : ""}>
                    {x.kind === "Income" ? "+" : "−"}
                    {money(x.amount)}
                  </b>
                </button>
              ))}
              {!visible.length && (
                <p>
                  No transactions to show.{" "}
                  {accounts.length
                    ? "Add a transaction or change the month."
                    : "Add an account to get started."}
                </p>
              )}
            </article>
            {home && (
              <article>
                {heading("Monthly budgets", "Budgets")}
                {budgets.slice(0, 4).map(progress)}
                {!budgets.length && (
                  <button className="link" onClick={() => add("Budget")}>
                    Set your first budget
                  </button>
                )}
              </article>
            )}
          </div>
        )}
        {kind && (
          <article>
            <h2>
              {
                {
                  Account: "Account balances",
                  Reminder: "Upcoming payments",
                  Goal: "Savings goals",
                  Budget: "Monthly limits",
                }[kind]
              }
            </h2>
            {["Budget", "Goal"].includes(kind) &&
              (kind === "Goal" ? all(kind) : budgets).map(progress)}
            {kind === "Account" &&
              accounts.map((a) => (
                <button key={a.id} className="line" onClick={() => editor(a)}>
                  <Wallet size={20} />
                  <b>{a.label}</b>
                  <strong>
                    {money(
                      balance([
                        a,
                        ...ledger.filter(
                          (x) => x.account === a.id && x.date <= today(),
                        ),
                      ]),
                    )}
                  </strong>
                  <Pencil size={16} />
                </button>
              ))}
            {kind === "Reminder" &&
              reminders.map((r) => (
                <div key={r.id} className="line">
                  <button onClick={() => editor(r)}>
                    <Badge category={r.category} />
                    <div>
                      <b>
                        {r.label} · {money(r.amount)}
                      </b>
                      <small className={r.date <= today() ? "danger" : ""}>
                        {r.date < today()
                          ? "Overdue · "
                          : r.date === today()
                            ? "Due today · "
                            : ""}
                        {displayDate(r.date)} · {r.cadence} · {account(r)}
                      </small>
                    </div>
                    <Pencil size={16} />
                  </button>
                  <a
                    href={calendar(r)}
                    target="_blank"
                    rel="noreferrer"
                    title="Add to Google Calendar"
                  >
                    <CalendarPlus size={20} />
                  </a>
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      confirm(
                        "Record this expense today and advance the due date?",
                      ) && save(r, "pay")
                    }
                  >
                    Mark paid
                  </button>
                </div>
              ))}
            {!(kind === "Budget" ? budgets : all(kind)).length && (
              <p>No entries yet. Use the add button above to get started.</p>
            )}
          </article>
        )}
        {page === "Admin" && (
          <article>Registered users · {stats?.members}</article>
        )}
      </main>
      {!mobile && <PhoneNav {...{ page, go, show, notices }} />}
      {edit && (
        <Editor
          row={edit}
          {...{ accounts, month, busy, error, save }}
          close={() => editor(null)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <>
    <Connection />
    {user ? <App /> : <Login />}
  </>,
);
