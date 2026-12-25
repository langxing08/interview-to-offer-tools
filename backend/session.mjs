// Session + account helpers shared by the site's own API routes.
// Reads the shipsite_session cookie the platform auth kit writes
// (lib/shipsite-auth.mjs: token_hash = SHA-256 hex of the cookie token).

const encoder = new TextEncoder();

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export function sha256Hex(text) {
  return crypto.subtle.digest("SHA-256", encoder.encode(String(text))).then((digest) =>
    [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join(""),
  );
}

export function wantsHtml(request) {
  const mode = (request.headers.get("sec-fetch-mode") ?? "").toLowerCase();
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  return mode === "navigate" || accept.includes("text/html");
}

export function originOf(request) {
  try { return new URL(request.url).origin; } catch { return ""; }
}

// In-memory sliding-window rate limiter (per isolate, keyed by caller).
const rateBuckets = new Map();
export function rateLimited(key, limit, windowMs = 60000) {
  const now = Date.now();
  const hits = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  const full = hits.length >= limit;
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (!v.some((t) => now - t < windowMs)) rateBuckets.delete(k);
    }
  }
  return full;
}

export async function readSession(request, db) {
  if (!db) return null;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  const tokenHash = await sha256Hex(match[1]);
  let row;
  try {
    row = await db.prepare("SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=?").bind(tokenHash).first();
  } catch { return null; }
  if (!row) return null;
  const expires = Date.parse(String(row.expires_at ?? ""));
  if (!Number.isFinite(expires) || expires < Date.now()) return null;
  return row;
}

export async function ensureAccount(db, googleSub, email) {
  if (!db || !googleSub) return null;
  await db.prepare(
    "INSERT INTO accounts (id, google_sub, email, tier, status, created_at) VALUES (?, ?, ?, 'free', 'active', ?) " +
    "ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email",
  ).bind(crypto.randomUUID(), googleSub, email ?? "", new Date().toISOString()).run();
  return db.prepare("SELECT id, google_sub, email, tier, status, created_at FROM accounts WHERE google_sub=?").bind(googleSub).first();
}

export function clientKey(request) {
  return request.headers.get("cf-connecting-ip") ?? "local";
}
