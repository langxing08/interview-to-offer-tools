// POST /api/_site/contact — stores a contact message in D1
// (shipsite_contact_messages), rate-limited per IP. The contact page's status
// line reports whether the message was stored.
//
// Storage contract (owner-accounts): one row per message with
//   id         "msg_" + 16 lowercase hex chars
//   path       the page the message was sent from
//   payload    JSON object carrying name, email and message (plus any other
//              field the form had)
//   created_at ISO timestamp
// A table left over from the earlier wide schema (email/name/message columns)
// is migrated in place on first write.

import { json, wantsHtml, rateLimited, clientKey, originOf } from "./session.mjs";

async function ensureTable(db) {
  if (!db) throw new Error("db_missing");
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (" +
    "id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)",
  ).run();
  // Migrate the earlier wide schema (id, email, name, message, created_at,
  // ip, user_agent) into the contract above, keeping any rows it holds.
  const info = await db.prepare("PRAGMA table_info(shipsite_contact_messages)").all();
  const cols = (info?.results ?? []).map((row) => row.name);
  if (cols.includes("email") && !cols.includes("payload")) {
    await db.batch([
      db.prepare(
        "CREATE TABLE shipsite_contact_messages_new (" +
        "id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)",
      ),
      db.prepare(
        "INSERT OR IGNORE INTO shipsite_contact_messages_new " +
        "SELECT id, '/contact/', " +
        "json_object('name', COALESCE(name, ''), 'email', COALESCE(email, ''), 'message', COALESCE(message, '')), " +
        "created_at FROM shipsite_contact_messages",
      ),
      db.prepare("DROP TABLE shipsite_contact_messages"),
      db.prepare("ALTER TABLE shipsite_contact_messages_new RENAME TO shipsite_contact_messages"),
    ]);
  }
}

function newMessageId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return `msg_${hex}`;
}

function sentFromPath(request) {
  try {
    const referer = new URL(request.headers.get("referer") ?? "");
    if (referer.origin === originOf(request)) return referer.pathname;
  } catch {}
  return "/contact/";
}

export async function handleContact(request, env) {
  let url;
  try { url = new URL(request.url); } catch { return null; }
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  if (pathname !== "/api/_site/contact") return null;
  if (request.method !== "POST") {
    if (wantsHtml(request)) return Response.redirect(`${originOf(request)}/contact/`, 302);
    return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  if (rateLimited(`contact:${clientKey(request)}`, 5)) return json({ error: "rate_limited" }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  if (!body || typeof body !== "object") return json({ error: "invalid_json" }, 400);
  const email = String(body.email ?? "").trim();
  const name = String(body.name ?? "").trim().slice(0, 200);
  const message = String(body.message ?? "").trim();
  if (!/[^\s@]+@[^\s@]+\.[^\s@]+/.test(email)) return json({ error: "invalid_email" }, 400);
  if (!message) return json({ error: "missing_message" }, 400);
  if (email.length > 300 || message.length > 10000) return json({ error: "input_too_large" }, 413);
  // Any further field the form carries travels along in the payload.
  const payload = { name, email, message };
  for (const [key, value] of Object.entries(body)) {
    if (key in payload || typeof value !== "string") continue;
    const trimmed = value.trim().slice(0, 500);
    if (trimmed) payload[key] = trimmed;
  }
  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
    ).bind(newMessageId(), sentFromPath(request), JSON.stringify(payload), new Date().toISOString()).run();
  } catch (error) {
    console.error("contact storage failed", error?.message ?? error);
    return json({ error: "storage_unavailable" }, 503);
  }
  return json({ ok: true, stored: true });
}
