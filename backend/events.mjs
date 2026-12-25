// POST /api/_site/events — accepts the kit's single measurement event
// {name, path, props, sid}. Aggregate events carry no identifiers: sid is
// dropped when empty, trial_task is rejected at public ingestion.

import { json, wantsHtml, rateLimited, clientKey, originOf } from "./session.mjs";

async function ensureTable(db) {
  if (!db) throw new Error("db_missing");
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_events (" +
    "id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, props TEXT, sid TEXT, site_version_id TEXT, created_at TEXT NOT NULL)",
  ).run();
}

export async function handleEvents(request, env) {
  let url;
  try { url = new URL(request.url); } catch { return null; }
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  if (pathname !== "/api/_site/events") return null;
  if (request.method !== "POST") {
    if (wantsHtml(request)) return Response.redirect(`${originOf(request)}/`, 302);
    return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  if (rateLimited(`events:${clientKey(request)}`, 120)) return json({ error: "rate_limited" }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const name = String(body?.name ?? "").trim();
  if (!name || name.length > 120) return json({ error: "invalid_name" }, 400);
  if (name === "trial_task") return json({ error: "trial_task_rejected" }, 403);
  const path = String(body?.path ?? "").slice(0, 512);
  let props = body?.props;
  if (props == null) props = {};
  if (typeof props !== "object" || Array.isArray(props)) return json({ error: "invalid_props" }, 400);
  const sid = String(body?.sid ?? "").trim();
  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, sid, site_version_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      crypto.randomUUID(), name, path, JSON.stringify(props).slice(0, 4000),
      sid || null, String(props.site_version_id ?? env.SHIPSITE_EVENT_VERSION ?? "").slice(0, 64) || null,
      new Date().toISOString(),
    ).run();
  } catch {
    return json({ error: "storage_unavailable" }, 503);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
