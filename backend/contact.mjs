// POST /api/_site/contact — stores a contact message in D1
// (shipsite_contact_messages), rate-limited per IP. The contact page's status
// line reports whether the message was stored.

import { json, wantsHtml, rateLimited, clientKey, originOf } from "./session.mjs";

async function ensureTable(db) {
  if (!db) throw new Error("db_missing");
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (" +
    "id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, message TEXT NOT NULL, " +
    "created_at TEXT NOT NULL, ip TEXT, user_agent TEXT)",
  ).run();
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
  const email = String(body?.email ?? "").trim();
  const name = String(body?.name ?? "").trim().slice(0, 200);
  const message = String(body?.message ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);
  if (!message) return json({ error: "missing_message" }, 400);
  if (email.length > 300 || message.length > 10000) return json({ error: "input_too_large" }, 413);
  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, email, name, message, created_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), email, name || null, message, new Date().toISOString(), clientKey(request), (request.headers.get("user-agent") ?? "").slice(0, 300)).run();
  } catch {
    return json({ error: "storage_unavailable" }, 503);
  }
  return json({ ok: true, stored: true });
}
