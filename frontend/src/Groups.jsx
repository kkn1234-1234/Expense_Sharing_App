import { Share } from "./mobile";
import React, { useState, useEffect, useRef } from "react";
import {
  UsersRound,
  Plus,
  ArrowRight,
  Copy,
  MessageCircle,
  Receipt,
  ArrowLeftRight,
  Send,
  Bell,
  Check,
  UserPlus,
} from "lucide-react";
import { api, today, currency, displayDate } from "./data";
import { divide } from "./planning";
import { Modal } from "./Modal";
import "./groups.css";

function Bill({ state, fmt, post, busy }) {
  const [amount, setAmount] = useState("");
  const [weights, set] = useState(
    Object.fromEntries(state.people.map((p) => [p.id, 1])),
  );
  const people = state.people.filter((p) => weights[p.id] != null);
  const amounts = divide(
    +amount,
    people.map((p) => Number(weights[p.id])),
  );
  function submit(e) {
    e.preventDefault();
    if (!amounts.length) return;
    post("expense", {
      ...Object.fromEntries(new FormData(e.target)),
      cents: Math.round(+amount * 100),
      shares: Object.fromEntries(
        people.map((p, i) => [p.id, Math.round(amounts[i] * 100)]),
      ),
    });
  }
  return (
    <form onSubmit={submit}>
      <label>
        What was it for?
        <input
          name="body"
          required
          maxLength={90}
          placeholder="Dinner, taxi, rent…"
        />
      </label>
      <label>
        Bill total
        <input
          type="number"
          required
          min=".01"
          max="1000000000"
          step=".01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
        />
      </label>
      <label>
        Paid by
        <select name="sender" defaultValue={state.me}>
          {state.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nickname}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date
        <input type="date" name="date" required defaultValue={today()} />
      </label>
      <div>
        <b>Who shared it?</b>
        <small>
          Uncheck anyone who sat out. Keep 1 share each for an equal split or
          change the numbers for uneven portions.
        </small>
      </div>
      {state.people.map((p) => (
        <div className="shareRow" key={p.id}>
          <label>
            <input
              type="checkbox"
              checked={weights[p.id] != null}
              onChange={(e) =>
                set({ ...weights, [p.id]: e.target.checked ? 1 : null })
              }
            />
            {p.nickname}
          </label>
          {weights[p.id] != null && (
            <>
              <input
                type="number"
                aria-label={"Shares for " + p.nickname}
                min="1"
                max="100"
                required
                value={weights[p.id]}
                onChange={(e) => set({ ...weights, [p.id]: e.target.value })}
              />
              <b>
                {amounts.length
                  ? fmt(Math.round(amounts[people.indexOf(p)] * 100))
                  : "—"}
              </b>
            </>
          )}
        </div>
      ))}
      {people.length === 0 && (
        <small className="danger">Choose at least one person.</small>
      )}
      <button className="primary" disabled={busy || !amounts.length}>
        Save shared expense
      </button>
    </form>
  );
}

export default function Groups({ groups, refresh, loadError }) {
  const [selected, select] = useState(""),
    [state, update] = useState(null),
    [tab, view] = useState("Balances"),
    [modal, open] = useState(""),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [code, token] = useState(""),
    [payment, pay] = useState(null),
    [copied, copy] = useState(false),
    [notice, notify] = useState("");
  const group = groups.find((g) => g.id === selected) || groups[0];
  const id = group?.id;
  const seq = useRef(0);
  async function read() {
    if (!id) return;
    const n = ++seq.current;
    try {
      const data = await api("groups/" + id);
      if (n === seq.current) update({ ...data, id });
    } catch (e) {
      if (n === seq.current) err(e.message);
    }
  }
  useEffect(() => {
    update(null);
    read();
    const timer = setInterval(() => {
      if (!document.hidden) read();
    }, 8000);
    return () => {
      clearInterval(timer);
      seq.current++;
    };
  }, [id]);
  function dialog(next) {
    open(next);
    err("");
    notify("");
    copy(false);
  }
  async function post(action, body) {
    if (busy) return;
    wait(true);
    err("");
    notify("");
    try {
      const fresh = ["create", "join"].includes(action);
      const data = await api(
        "groups" +
          (fresh
            ? action === "create"
              ? ""
              : "/join"
            : "/" + id + "/" + action),
        "POST",
        body,
      );
      if (action === "invite") {
        token(data.code);
        dialog("Invitation");
        return;
      }
      dialog("");
      if (fresh) {
        select(data.id);
        view("Balances");
      } else await read();
      await refresh();
      notify(
        {
          create: "Group created.",
          join: "You joined the group.",
          payment: "Repayment recorded.",
          confirm: "Payment confirmed.",
          reminder: "Reminder added to the group.",
          revoke: "Invitation revoked.",
          expense: "Bill saved.",
          person: "Guest added.",
          void: "Bill voided.",
        }[action] || "",
      );
    } catch (e) {
      err(e.message);
    } finally {
      wait(false);
    }
  }
  function simple(action) {
    return (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      if (action === "create")
        data.names = data.names
          .split(",")
          .map((n) => n.trim())
          .filter(Boolean);
      if (action === "payment") {
        data.cents = Math.round(+data.amount * 100);
        delete data.amount;
        data.sender = payment.from;
        data.recipient = payment.to;
      }
      post(action, data);
    };
  }
  const s = state?.id === id ? state : null;
  const person = (x) => s?.people.find((p) => p.id === x);
  const name = (x) => person(x)?.nickname || "Guest";
  const can = (x) => x === s.me || (s.owner && !person(x)?.linked);
  const fmt = (n) =>
    (n / 100).toLocaleString(undefined, {
      currency: group.currency,
      style: "currency",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  const bills =
    s?.events.filter((e) => e.kind === "expense" && e.status === "active") ||
    [];
  const pending =
    s?.events.filter((e) => e.kind === "payment" && e.status === "pending") ||
    [];
  const incoming =
    s?.events.filter(
      (e) =>
        e.kind === "reminder" && e.status === "active" && e.recipient === s.me,
    ) || [];
  const chats = s?.events.filter((e) => e.kind === "chat") || [];
  const sum = (fn) => bills.reduce((v, r) => v + fn(r), 0);
  const activity =
    s?.events.filter((e) => ["expense", "payment"].includes(e.kind)) || [];
  return (
    <div className="groups">
      <div className="groupActions">
        {group && (
          <select
            aria-label="Current group"
            value={id}
            disabled={busy}
            onChange={(e) => {
              select(e.target.value);
              view("Balances");
              dialog("");
            }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title} · {g.currency}
                {g.notices ? " (" + g.notices + ")" : ""}
              </option>
            ))}
          </select>
        )}
        <button className="outline" onClick={() => dialog("Join group")}>
          Join with code
        </button>
        <button className="primary" onClick={() => dialog("New group")}>
          <Plus size={17} />
          New group
        </button>
      </div>
      {!modal && (error || loadError) && (
        <p role="alert" className="danger">
          {error || loadError}
        </p>
      )}
      {notice && (
        <div className="groupNote" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
      {!group && !loadError && (
        <article className="start">
          <div>
            <small>SHARED EXPENSES</small>
            <h2>Only pay for your part.</h2>
            <p>
              Create a group for dinner, a trip or your home. Choose who shared
              each bill and see exactly who owes whom.
            </p>
            <button className="primary" onClick={() => dialog("New group")}>
              Create your first group <ArrowRight size={16} />
            </button>
          </div>
        </article>
      )}
      {s && (
        <>
          <article className="groupHero">
            <header>
              <div>
                <small>
                  {s.people.length}{" "}
                  {s.people.length === 1 ? "person" : "people"} ·{" "}
                  {group.currency}
                </small>
                <h2>{group.title}</h2>
              </div>
              <button
                onClick={() =>
                  dialog(
                    s.people.length === 1 && s.owner
                      ? "Add person"
                      : "Shared expense",
                  )
                }
              >
                <Plus size={17} />
                {s.people.length === 1 && s.owner ? "Add person" : "Add bill"}
              </button>
            </header>
            <div className="groupTotals">
              {[
                ["Group spending", sum((r) => r.cents)],
                ["Your share", sum((r) => r.shares[s.me] || 0)],
                ["You paid", sum((r) => (r.sender === s.me ? r.cents : 0))],
              ].map(([label, n]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{fmt(n)}</strong>
                </div>
              ))}
            </div>
          </article>
          <div className="groupTabs">
            {[
              ["Balances", ArrowLeftRight],
              ["History", Receipt],
              ["People", UsersRound],
              ["Chat", MessageCircle],
            ].map(([t, Icon]) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => {
                  view(t);
                  notify("");
                  err("");
                }}
              >
                <Icon size={17} />
                {t}
              </button>
            ))}
          </div>
          {tab === "Balances" && (
            <>
              {incoming.map((e) => (
                <article className="groupActions" key={e.id}>
                  <Bell size={18} /> {name(e.sender)} requests {fmt(e.cents)}
                  <button onClick={() => post("dismiss", { event: e.id })}>
                    Dismiss
                  </button>
                </article>
              ))}
              {pending.map((e) => (
                <article key={e.id}>
                  <b>
                    {name(e.sender)} reported paying {fmt(e.cents)} to{" "}
                    {name(e.recipient)}
                  </b>
                  <p>Waiting for receipt confirmation.</p>
                  <div className="groupActions">
                    {can(e.recipient) && (
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() => post("confirm", { event: e.id })}
                      >
                        Confirm received
                      </button>
                    )}
                    {(can(e.recipient) || s.me === e.sender) && (
                      <button
                        disabled={busy}
                        onClick={() => post("reject", { event: e.id })}
                      >
                        {can(e.recipient) ? "Decline" : "Cancel payment"}
                      </button>
                    )}
                  </div>
                </article>
              ))}
              <article>
                <h2>Who owes whom</h2>
                {!s.debts.length && (
                  <p>
                    {!bills.length
                      ? "Add a bill to see balances here."
                      : "All settled. No open balances."}
                  </p>
                )}
                {s.debts.map((b) => {
                  const waiting = pending.some(
                    (e) => e.sender === b.from && e.recipient === b.to,
                  );
                  return (
                    <div className="debt" key={b.from + b.to}>
                      <div>
                        <b>
                          {name(b.from)} owes {name(b.to)}
                        </b>
                        <strong>{fmt(b.cents)}</strong>
                      </div>
                      <div className="groupActions">
                        {can(b.to) && (
                          <button
                            className="link"
                            disabled={busy}
                            onClick={() =>
                              post("reminder", {
                                sender: b.from,
                                recipient: b.to,
                              })
                            }
                          >
                            <Bell size={15} />
                            Remind
                          </button>
                        )}
                        {(can(b.from) || can(b.to)) && !waiting && (
                          <button
                            className="outline"
                            onClick={() => {
                              pay(b);
                              dialog("Record repayment");
                            }}
                          >
                            Settle up
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <small>
                  Balances offset bills and confirmed payments between each
                  pair. Personal accounts stay separate.
                </small>
              </article>
              <article>
                <h2>Everyone’s share</h2>
                {s.people.map((p) => (
                  <details className="gdetail" key={p.id}>
                    <summary>
                      {p.nickname}
                      {p.id === s.me ? " (you)" : ""} ·{" "}
                      {fmt(sum((e) => e.shares[p.id] || 0))}
                    </summary>
                    <p>
                      Paid for the group ·{" "}
                      {fmt(sum((e) => (e.sender === p.id ? e.cents : 0)))}
                    </p>
                    {bills
                      .filter((e) => p.id in e.shares)
                      .map((e) => (
                        <p className="pair" key={e.id}>
                          {e.body} · {displayDate(e.date)}{" "}
                          <b>{fmt(e.shares[p.id])}</b>
                        </p>
                      ))}
                  </details>
                ))}
              </article>
            </>
          )}
          {tab === "History" && (
            <article>
              <h2>Bills and repayments</h2>
              {!activity.length && (
                <p>New bills and repayments will appear here.</p>
              )}
              {activity.map((e) => (
                <details key={e.id} className="gdetail">
                  <summary>
                    {e.kind === "expense"
                      ? e.body
                      : name(e.sender) + " paid " + name(e.recipient)}{" "}
                    · {fmt(e.cents)} {e.status !== "active" && " · " + e.status}
                  </summary>
                  <small>
                    {e.date
                      ? displayDate(e.date)
                      : new Date(e.created).toLocaleDateString()}{" "}
                    · Added by {name(e.actor)}
                  </small>
                  {e.kind === "expense" && (
                    <>
                      <p>Paid by {name(e.sender)}</p>
                      {Object.entries(e.shares).map(([p, n]) => (
                        <p className="pair" key={p}>
                          {name(p)}
                          <b>{fmt(n)}</b>
                        </p>
                      ))}
                      {e.status === "active" &&
                        (s.owner || e.actor === s.me) && (
                          <button
                            className="danger"
                            disabled={busy}
                            onClick={() =>
                              confirm(
                                "Void this bill? Its shares will be reversed. Confirmed repayments stay in the history.",
                              ) && post("void", { event: e.id })
                            }
                          >
                            Void bill
                          </button>
                        )}
                    </>
                  )}
                </details>
              ))}
            </article>
          )}
          {tab === "People" && (
            <article>
              <header>
                <h2>Group members</h2>
                {s.owner && (
                  <button
                    className="outline"
                    onClick={() => dialog("Add person")}
                  >
                    <UserPlus size={16} />
                    Add person
                  </button>
                )}
              </header>
              <p>
                Guests can share bills before they sign up. Give each guest
                their own private code to claim their history. Everyone who
                joins sees the group’s full history and chat.
              </p>
              {s.people.map((p) => (
                <div className="debt" key={p.id}>
                  <div>
                    <b>{p.nickname}</b>
                    <small>
                      {p.id === s.me ? "You" : p.linked ? "Joined" : "Guest"}
                    </small>
                  </div>
                  {s.owner && !p.linked && (
                    <div className="groupActions">
                      <button
                        onClick={() => post("invite", { person: p.id })}
                        disabled={busy}
                      >
                        Invite {p.nickname}
                      </button>
                      <button
                        onClick={() => post("revoke", { person: p.id })}
                        disabled={busy}
                      >
                        Revoke code
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </article>
          )}
          {tab === "Chat" && (
            <article>
              <header>
                <h2>Group chat</h2>
                <small>Refreshes every 8 seconds</small>
              </header>
              <form
                className="chatForm"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const input = e.currentTarget.elements.message;
                  const text = input.value;
                  await post("chat", { body: text });
                  if (input.value === text) input.value = "";
                }}
              >
                <input
                  name="message"
                  aria-label="Message"
                  required
                  maxLength="1000"
                  placeholder="Write to the group…"
                />
                <button className="primary" disabled={busy}>
                  <Send size={16} />
                  Send
                </button>
              </form>
              {!chats.length && <p>No messages yet.</p>}
              {chats.map((e) => (
                <div className="bubble" key={e.id}>
                  <b>{name(e.actor)}</b> ·{" "}
                  {new Date(e.created).toLocaleString()}
                  <p>{e.body}</p>
                </div>
              ))}
            </article>
          )}
        </>
      )}
      {modal && (
        <Modal title={modal} close={() => dialog("")}>
          {modal === "New group" && (
            <form onSubmit={simple("create")}>
              <label>
                Group name
                <input
                  name="title"
                  required
                  maxLength="80"
                  placeholder="Friday dinner"
                />
              </label>
              <label>
                Friends’ names (optional)
                <input name="names" placeholder="Asha, Ravi, Jo" />
              </label>
              <small>
                You’re included. Separate names with commas and use distinct
                nicknames. All bills use {currency}.
              </small>
              <button className="primary" disabled={busy}>
                Create group
              </button>
            </form>
          )}
          {modal === "Join group" && (
            <form onSubmit={simple("join")}>
              <label>
                Invitation code
                <input name="code" required />
              </label>
              <small>Use the private code the organizer created for you.</small>
              <button className="primary" disabled={busy}>
                Join group
              </button>
            </form>
          )}
          {modal === "Add person" && (
            <form onSubmit={simple("person")}>
              <label>
                Guest name
                <input name="title" required maxLength={60} />
              </label>
              <button disabled={busy} className="primary">
                Add guest
              </button>
            </form>
          )}
          {modal === "Invitation" && (
            <div className="tool">
              <label>
                Private code
                <input
                  readOnly
                  value={code}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <small>
                Share privately. This code works once for seven days and
                replaces any earlier code. Your guest can enter it under Groups
                → Join with code.
              </small>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    copy(true);
                  } catch {
                    err("Select the code and copy it manually.");
                  }
                }}
              >
                <Copy size={16} />
                {copied ? "Copied" : "Copy code"}
              </button>
              <Share
                text={
                  "Join " +
                  group.title +
                  " in TabMates. Open Groups, then Join with code. Private code: " +
                  code
                }
              >
                Share invitation
              </Share>
            </div>
          )}
          {modal === "Shared expense" && s && (
            <Bill {...{ state: s, fmt, post, busy }} />
          )}
          {modal === "Record repayment" && s && (
            <form onSubmit={simple("payment")}>
              <b>
                {name(payment.from)} → {name(payment.to)}
              </b>
              <label>
                Amount ({group.currency})
                <input
                  name="amount"
                  type="number"
                  step=".01"
                  min=".01"
                  max={payment.cents / 100}
                  defaultValue={payment.cents / 100}
                  required
                />
              </label>
              <small>
                No money is transferred.{" "}
                {can(payment.to)
                  ? "Confirm only money already received. Organizers act for unlinked guests."
                  : "The recipient must confirm before the balance changes."}
              </small>
              <button className="primary" disabled={busy}>
                {can(payment.to) ? "Record received payment" : "Report payment"}
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
        </Modal>
      )}
    </div>
  );
}
