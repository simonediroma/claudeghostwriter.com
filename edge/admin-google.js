/**
 * Google account connection for the Search Console tab of /admin (OAuth 2.0, web server flow).
 *
 *   /admin/google/connect   → redirects to Google's consent screen (scope webmasters.readonly, offline access)
 *   /admin/google/callback  → exchanges the code for a refresh token and shows it once, to be saved as the
 *                             GSC_REFRESH_TOKEN secret (the Worker has no storage of its own)
 *
 * Secrets: GSC_OAUTH_CLIENT_ID, GSC_OAUTH_CLIENT_SECRET (Google Cloud → OAuth client, type "Web application",
 * authorized redirect URI <BASE>/admin/google/callback), then GSC_REFRESH_TOKEN.
 * Both routes sit behind the /admin Basic auth (admin.js).
 */
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const STATE_COOKIE = "gsc_oauth_state";

export const redirectUri = (env, url) => new URL("/admin/google/callback", env.BASE || url.origin).href;
export const oauthConfigured = (env) => Boolean(env.GSC_OAUTH_CLIENT_ID && env.GSC_OAUTH_CLIENT_SECRET);

/** Handles /admin/google/*; returns null for other paths. */
export async function handleGoogle(req, url, env, page) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/html; charset=utf-8" };
  if (!url.pathname.startsWith("/admin/google/")) return null;
  if (!oauthConfigured(env)) return new Response(page(`<p class="warn">Set the GSC_OAUTH_CLIENT_ID and GSC_OAUTH_CLIENT_SECRET secrets first.</p>`), { status: 503, headers });

  if (url.pathname === "/admin/google/connect") {
    const state = crypto.randomUUID();
    const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    auth.search = new URLSearchParams({ client_id: env.GSC_OAUTH_CLIENT_ID, redirect_uri: redirectUri(env, url), response_type: "code",
      scope: SCOPE, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state }).toString();
    return new Response(null, { status: 302, headers: { Location: auth.href, "Cache-Control": "no-store",
      "Set-Cookie": `${STATE_COOKIE}=${state}; Path=/admin/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (url.pathname === "/admin/google/callback") {
    const cookie = (req.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([^;]+)`))?.[1];
    if (url.searchParams.get("error")) return new Response(page(`<p class="warn">Google: ${esc(url.searchParams.get("error"))}</p>`), { status: 400, headers });
    if (!cookie || cookie !== url.searchParams.get("state")) {
      return new Response(page(`<p class="warn">Invalid or expired state: <a href="/admin/google/connect">start again</a>.</p>`), { status: 400, headers });
    }
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code: url.searchParams.get("code") || "", client_id: env.GSC_OAUTH_CLIENT_ID,
        client_secret: env.GSC_OAUTH_CLIENT_SECRET, redirect_uri: redirectUri(env, url), grant_type: "authorization_code" }),
    });
    const d = await res.json().catch(() => ({}));
    const clear = `${STATE_COOKIE}=; Path=/admin/google; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
    if (!d.refresh_token) {
      return new Response(page(`<p class="warn">No refresh token from Google (${esc(d.error_description || d.error || "HTTP " + res.status)}).
        <a href="/admin/google/connect">Try again</a>.</p>`), { status: 502, headers: { ...headers, "Set-Cookie": clear } });
    }
    return new Response(page(`<section><h2>Google account connected</h2>
<p>Last step: save this value as the <b>GSC_REFRESH_TOKEN</b> secret of the <b>claudeghostwriter-edge</b> Worker
(Cloudflare → Workers &amp; Pages → claudeghostwriter-edge → Settings → Variables and Secrets → Add, type Secret).
It is shown only now and is not stored anywhere else.</p>
<textarea readonly rows="3" style="width:100%;font:13px ui-monospace,monospace" onclick="this.select()">${esc(d.refresh_token)}</textarea>
<p>Then open the <a href="/admin?tab=search">Search Console tab</a>.</p></section>`), { headers: { ...headers, "Set-Cookie": clear } });
  }
  return new Response("Not found", { status: 404, headers });
}

/** Access token from the stored refresh token. */
export async function userToken(env) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GSC_OAUTH_CLIENT_ID, client_secret: env.GSC_OAUTH_CLIENT_SECRET,
      refresh_token: env.GSC_REFRESH_TOKEN, grant_type: "refresh_token" }),
  });
  const d = await res.json().catch(() => ({}));
  if (!d.access_token) {
    throw new Error(`Google auth: ${d.error_description || d.error || "HTTP " + res.status}` +
      (d.error === "invalid_grant" ? " — the connection expired or was revoked: reconnect from the Search Console tab." : ""));
  }
  return d.access_token;
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
