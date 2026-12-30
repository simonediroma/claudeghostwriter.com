/**
 * Login for /admin: a form asking for the ADMIN_PASSWORD secret, then a signed session cookie.
 *
 *   GET  /admin/login    → the form (?next= is the /admin page to go back to)
 *   POST /admin/login    → checks the password, sets the cookie. ADMIN_LOGIN_LIMIT binding caps attempts per IP.
 *   POST /admin/logout   → clears the cookie
 *
 * No storage: the cookie is "<expiry>.<HMAC-SHA256 of the expiry, keyed with ADMIN_PASSWORD>", so changing the
 * password closes every session. SameSite=Lax, not Strict: the return from Google's consent screen needs the cookie.
 */
const COOKIE = "admin_session";
const TTL = 7 * 86400; // seconds
const enc = new TextEncoder();

/** Response for login, logout and visitors without a session; null when the request is authenticated. */
export async function handleLogin(req, url, env, host, headers) {
  const redirect = (Location, cookie) => new Response(null, { status: 303, headers: { ...headers, Location, ...(cookie ? { "Set-Cookie": cookie } : {}) } });
  const form = (next, error = "", status = 200, extra = {}) => new Response(loginPage(host, next, error), { status, headers: { ...headers, ...extra,
    "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });

  if (url.pathname === "/admin/logout") {
    if (req.method !== "POST") return redirect("/admin");
    return redirect("/admin/login", setCookie("", 0));
  }
  if (url.pathname === "/admin/login") {
    if (req.method !== "POST") {
      const next = safeNext(url.searchParams.get("next"), url);
      return (await hasSession(req, env.ADMIN_PASSWORD)) ? redirect(next) : form(next);
    }
    const data = await req.formData().catch(() => new FormData());
    const next = safeNext(data.get("next"), url);
    if (env.ADMIN_LOGIN_LIMIT) {
      const { success } = await env.ADMIN_LOGIN_LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "unknown" });
      if (!success) return form(next, "Too many attempts: try again in a minute.", 429, { "Retry-After": "60" });
    }
    if (!(await samePassword(String(data.get("password") || ""), env.ADMIN_PASSWORD))) return form(next, "Wrong password.", 401);
    const exp = String(Math.floor(Date.now() / 1000) + TTL);
    return redirect(next, setCookie(`${exp}.${await sign(exp, env.ADMIN_PASSWORD)}`, TTL));
  }
  if (await hasSession(req, env.ADMIN_PASSWORD)) return null;
  const here = url.pathname + url.search;
  return redirect("/admin/login" + (here === "/admin" ? "" : "?" + new URLSearchParams({ next: here })));
}

const setCookie = (value, age) => `${COOKIE}=${value}; Path=/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

/** Only pages of this dashboard: anything else (other sites included) becomes /admin. */
function safeNext(next, url) {
  try {
    const u = new URL(String(next || "/admin"), url.origin);
    const inside = u.pathname === "/admin" || u.pathname.startsWith("/admin/");
    if (u.origin === url.origin && inside && !/^\/admin\/log(in|out)$/.test(u.pathname)) return u.pathname + u.search;
  } catch { /* not a URL */ }
  return "/admin";
}

const hmacKey = (password, usage) => crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
const payload = (exp) => enc.encode(`${COOKIE}:${exp}`);

async function sign(exp, password) {
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(password, "sign"), payload(exp)));
  return [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hasSession(req, password) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`).exec(req.headers.get("Cookie") || "");
  if (!m || Number(m[1]) <= Date.now() / 1000) return false;
  const mac = Uint8Array.from(m[2].match(/../g), (h) => parseInt(h, 16));
  return crypto.subtle.verify("HMAC", await hmacKey(password, "verify"), mac, payload(m[1]));
}

async function samePassword(given, password) {
  const [a, b] = await Promise.all([given, password].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  return crypto.subtle.timingSafeEqual(a, b);
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function loginPage(host, next, error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Log in — Admin — ${esc(host)}</title><style>
:root{color-scheme:light dark;--fg:#1d1d1f;--mut:#6e6e73;--bg:#fafaf9;--card:#fff;--line:#e5e5e3;--acc:#5b6cff;--on:#fff;--bad:#d4380d}
@media(prefers-color-scheme:dark){:root{--fg:#ececec;--mut:#9a9a9f;--bg:#161617;--card:#1f1f21;--line:#2e2e31;--acc:#8b97ff;--on:#161617;--bad:#ff7a45}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;font:14px/1.45 system-ui,sans-serif;color:var(--fg);background:var(--bg)}
form{width:100%;max-width:340px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:24px}
h1{font-size:18px;margin:0 0 18px}label{display:block;color:var(--mut);margin-bottom:6px}
input,button{width:100%;font:inherit;font-size:16px;border-radius:6px;padding:9px 12px}
input{color:inherit;background:var(--bg);border:1px solid var(--line)}
button{margin-top:14px;background:var(--acc);border:1px solid var(--acc);color:var(--on);cursor:pointer}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}.warn{color:var(--bad);margin:10px 0 0}
</style></head><body><form method="post" action="/admin/login"><h1>${esc(host)} — admin</h1>
<input type="hidden" name="next" value="${esc(next)}">
<label for="password">Password</label>
<input id="password" type="password" name="password" autocomplete="current-password" required autofocus${error ? ` aria-invalid="true" aria-describedby="error"` : ""}>
${error ? `<p class="warn" id="error" role="alert">${esc(error)}</p>` : ""}<button>Log in</button></form></body></html>`;
}
