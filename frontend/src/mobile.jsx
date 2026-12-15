import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  UsersRound,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Menu,
  Download,
  Share2,
} from "lucide-react";

let deferred;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e;
  window.dispatchEvent(new Event("installready"));
});
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  window.isSecureContext
) {
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline help is unavailable."));
}
export function Install() {
  const [available, set] = useState(!!deferred);
  useEffect(() => {
    const ready = () => set(true),
      done = () => {
        deferred = null;
        set(false);
      };
    window.addEventListener("installready", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("installready", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return available ? (
    <button
      className="install"
      type="button"
      onClick={async () => {
        const event = deferred;
        if (!event) return;
        deferred = null;
        set(false);
        await event.prompt();
      }}
    >
      <Download size={17} /> Install TabMates
    </button>
  ) : null;
}
export function Share({ text, children }) {
  const [failed, set] = useState(false);
  if (!navigator.share) return null;
  return (
    <>
      <button
        className="outline"
        type="button"
        onClick={async () => {
          set(false);
          try {
            await navigator.share({ title: "TabMates", text });
          } catch (e) {
            if (e.name !== "AbortError") set(true);
          }
        }}
      >
        <Share2 size={16} />
        {children}
      </button>
      {failed && (
        <small>Sharing unavailable. Use the copy option instead.</small>
      )}
    </>
  );
}
const destinations = [
  ["Dashboard", "Home", LayoutDashboard],
  ["Groups", "Groups", UsersRound],
  ["Transactions", "Activity", ArrowLeftRight],
  ["Reports", "Reports", ChartNoAxesCombined],
];
export function PhoneNav({ page, go, show, notices }) {
  return (
    <nav className="phoneNav" aria-label="Quick navigation">
      {destinations.map(([to, label, Icon]) => (
        <button
          key={to}
          onClick={() => go(to)}
          aria-current={to === page ? "page" : undefined}
        >
          <Icon size={20} />
          {label}
          {to === "Groups" && notices > 0 && (
            <span aria-label="Unread updates" />
          )}
        </button>
      ))}
      <button onClick={() => show(true)}>
        <Menu size={20} />
        More
      </button>
    </nav>
  );
}
export function Connection() {
  const [online, set] = useState(navigator.onLine);
  useEffect(() => {
    const status = () => set(navigator.onLine);
    window.addEventListener("offline", status);
    window.addEventListener("online", status);
    return () => {
      window.removeEventListener("offline", status);
      window.removeEventListener("online", status);
    };
  }, []);
  return !online ? (
    <div className="lost" role="status">
      Offline · Reconnect before saving changes.
    </div>
  ) : null;
}
