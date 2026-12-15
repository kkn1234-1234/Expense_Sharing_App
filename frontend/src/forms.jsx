import { Install } from "./mobile";
import Google from "./Google";
import Brand from "./Brand";
import React, { useState } from "react";
import { Trash2, Eye, EyeOff } from "lucide-react";
import { cat, today, api, currency, currencies } from "./data";
import { Converter } from "./tools";
import { Modal } from "./Modal";
const zones = [
  ...new Set([
    "Asia/Kolkata",
    "UTC",
    ...(Intl.supportedValuesOf?.("timeZone") || [
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ]),
  ]),
];
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const names = new Intl.DisplayNames(["en"], { type: "currency" });
export function Login() {
  const [reveal, toggle] = useState(false);
  const [register, set] = useState(false),
    [error, err] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    try {
      const user = await api(
        "auth/" + (register ? "register" : "login"),
        "POST",
        Object.fromEntries(new FormData(e.target)),
      );
      sessionStorage.setItem("user", JSON.stringify(user));
      location.reload();
    } catch (ex) {
      err(ex.message);
      wait(false);
    }
  }
  return (
    <div className="welcome">
      <div className="coast" aria-hidden="true"></div>
      <section>
        <div className="brand">
          <Brand />
        </div>
        <h1>{register ? "Create account" : "Sign in"}</h1>
        <p>
          {register
            ? "Set up your personal expense tracker."
            : "Split bills with friends and track your spending."}
        </p>
        <Install />
        <Google err={err} />
        <form onSubmit={submit}>
          {register && (
            <label>
              Full name
              <input name="name" required maxLength="60" />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              type="email"
            />
          </label>
          <label>
            Password
            <input
              autoComplete={register ? "new-password" : "current-password"}
              type={reveal ? "text" : "password"}
              name="password"
              minLength="8"
              required
              placeholder="At least 8 characters"
            />
          </label>
          <button
            type="button"
            className="reveal"
            onClick={() => toggle(!reveal)}
          >
            {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
            {reveal ? "Hide password" : "Show password"}
          </button>
          {register && (
            <>
              <label>
                Home currency
                <select name="currency" defaultValue="INR">
                  {currencies.map((c) => (
                    <option key={c} value={c}>
                      {c} · {names.of(c)}
                    </option>
                  ))}
                </select>
                <small>
                  Used for all accounts. Choose once when you register.
                </small>
              </label>
              <label>
                Time zone
                <select
                  name="zone"
                  defaultValue={zones.includes(localZone) ? localZone : "UTC"}
                >
                  {zones.map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <div className="danger" role="alert">
            {error}
          </div>
          <button className="primary" disabled={busy}>
            {register ? "Create account" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              set(!register);
              err("");
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create account"}
          </button>
        </form>
      </section>
    </div>
  );
}
export function Editor({ row, accounts, close, save, month, busy, error }) {
  const [amount, change] = useState(row.amount ?? "");
  const [convert, show] = useState(false);
  const [kind, set] = useState(row.kind);
  const tx = ["Income", "Expense"].includes(kind),
    linked = tx || kind === "Reminder",
    budget = kind === "Budget",
    goal = kind === "Goal";
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (budget) {
      data.label = data.category;
      data.date += "-01";
    }
    if (goal) {
      data.saved = Number(data.saved);
      data.date = data.date || null;
    }
    save({ ...row, ...data, kind, amount: Number(data.amount) });
  }
  return (
    <Modal
      title={
        (row.id ? "Edit " : "Add ") + (tx ? "transaction" : kind.toLowerCase())
      }
      close={close}
    >
      <form onSubmit={submit}>
        {tx && !row.id && (
          <div className="tabs">
            {["Expense", "Income"].map((k) => (
              <button
                type="button"
                key={k}
                className={k === kind ? "active" : ""}
                onClick={() => set(k)}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {!budget && (
          <label>
            {tx ? "Description" : "Name"}
            <input
              required
              pattern=".*\S.*"
              maxLength="90"
              defaultValue={row.label}
              name="label"
            />
          </label>
        )}
        <label>
          {kind === "Account" ? "Opening balance" : goal ? "Target" : "Amount"}{" "}
          ({currency})
          <input
            name="amount"
            type="number"
            step=".01"
            min={kind === "Account" ? undefined : ".01"}
            required
            value={amount}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {tx && (
          <>
            <button
              className="link convert"
              type="button"
              onClick={() => show(!convert)}
            >
              {convert ? "Close converter" : "Enter a foreign receipt"}
            </button>
            {convert && (
              <Converter
                apply={(value) => {
                  change(value);
                  show(false);
                }}
              />
            )}
          </>
        )}
        {goal && (
          <label>
            Target date (optional)
            <input type="date" name="date" defaultValue={row.date || ""} />
          </label>
        )}
        {goal && (
          <label>
            Saved ({currency})
            <input
              type="number"
              name="saved"
              required
              min="0"
              step=".01"
              defaultValue={row.saved ?? 0}
            />
          </label>
        )}
        {(linked || budget) && (
          <>
            <label>
              Category
              <select key={kind} name="category" defaultValue={row.category}>
                {(kind === "Income"
                  ? ["Salary", "Freelance", "Investments", "Other"]
                  : cat
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {linked && (
              <label>
                Account
                <select name="account" required defaultValue={row.account}>
                  {accounts.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {budget ? "Month" : tx ? "Date" : "Next due"}
              <input
                type={budget ? "month" : "date"}
                required
                name="date"
                defaultValue={
                  budget
                    ? row.date?.slice(0, 7) || month
                    : row.date ||
                      (today().startsWith(month) ? today() : month + "-01")
                }
              />
            </label>
          </>
        )}
        {kind === "Reminder" && (
          <label>
            Repeat
            <select name="cadence" defaultValue={row.cadence || "Monthly"}>
              <option>Weekly</option>
              <option>Monthly</option>
              <option>Yearly</option>
            </select>
          </label>
        )}
        {!convert && error && <div className="danger">{error}</div>}
        <footer>
          {row.id && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() =>
                confirm("Delete this entry?") && save(row, "delete")
              }
            >
              <Trash2 size={17} />
              Delete
            </button>
          )}
          <button className="primary" disabled={busy || convert}>
            Save {tx ? "transaction" : kind.toLowerCase()}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
