import React, { useEffect, useState } from "react";
import { api } from "./data";
const random = () => crypto.randomUUID().replaceAll("-", "");
export default function Google({ err }) {
  const [config, set] = useState(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("code") || params.has("error")) {
      history.replaceState(null, "", location.pathname);
      const stored = JSON.parse(sessionStorage.getItem("google") || "null");
      sessionStorage.removeItem("google");
      if (
        !stored ||
        stored.state !== params.get("state") ||
        !params.get("code")
      )
        return void err("Google sign-in cancelled or expired.");
      api("auth/google", "POST", {
        code: params.get("code"),
        verifier: stored.verifier,
      })
        .then((user) => {
          sessionStorage.setItem("user", JSON.stringify(user));
          location.reload();
        })
        .catch((e) => err(e.message));
    } else
      api("auth/google")
        .then((x) => {
          if (x.client && x.redirect === location.origin + "/") set(x);
        })
        .catch(() => {});
  }, []);
  async function start() {
    const state = random(),
      verifier = random() + random();
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(verifier),
    );
    const code_challenge = btoa(String.fromCharCode(...new Uint8Array(bytes)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    sessionStorage.setItem("google", JSON.stringify({ state, verifier }));
    location.assign(
      "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          state,
          client_id: config.client,
          redirect_uri: config.redirect,
          response_type: "code",
          scope: "openid email profile",
          code_challenge,
          code_challenge_method: "S256",
        }),
    );
  }
  return config ? (
    <div>
      <button className="outline" type="button" onClick={start}>
        Continue with Google
      </button>
      <small>
        New Google accounts start in INR and India time. To choose another
        region, register with email.
      </small>
    </div>
  ) : null;
}
