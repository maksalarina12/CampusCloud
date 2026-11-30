import { api, setAccessToken } from "./api";
import type { User } from "@campuscloud/shared";
const base64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
function config() {
  const domain = import.meta.env.VITE_COGNITO_DOMAIN,
    client = import.meta.env.VITE_COGNITO_CLIENT_ID,
    redirect = import.meta.env.VITE_AUTH_REDIRECT_URI;
  if (
    !domain?.startsWith("https://") ||
    !client ||
    !redirect?.startsWith("https://")
  )
    throw new Error(
      "Login AWS belum dikonfigurasi. Domain Cognito, client ID, dan callback HTTPS diperlukan.",
    );
  return { domain, client, redirect };
}
export async function signIn() {
  const c = config(),
    verifier = base64(crypto.getRandomValues(new Uint8Array(48))),
    state = base64(crypto.getRandomValues(new Uint8Array(24)));
  sessionStorage.setItem("campuscloud.pkce", verifier);
  sessionStorage.setItem("campuscloud.state", state);
  const challenge = base64(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  );
  const q = new URLSearchParams({
    client_id: c.client,
    redirect_uri: c.redirect,
    response_type: "code",
    scope: "openid email profile campuscloud/api",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  window.location.assign(`${c.domain}/oauth2/authorize?${q}`);
}
export async function completeSignIn() {
  const c = config(),
    q = new URLSearchParams(window.location.search),
    state = sessionStorage.getItem("campuscloud.state"),
    verifier = sessionStorage.getItem("campuscloud.pkce");
  if (!state || q.get("state") !== state || !verifier || !q.get("code"))
    throw new Error("Sesi login tidak valid. Ulangi dari halaman masuk.");
  sessionStorage.removeItem("campuscloud.state");
  sessionStorage.removeItem("campuscloud.pkce");
  const response = await fetch(`${c.domain}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: c.client,
      redirect_uri: c.redirect,
      code: q.get("code")!,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error("Pertukaran token Cognito gagal.");
  const result = await response.json();
  if (typeof result.access_token !== "string")
    throw new Error("Access token tidak tersedia.");
  setAccessToken(result.access_token);
  const user = await api<User>("/me");
  return { token: result.access_token as string, user };
}
