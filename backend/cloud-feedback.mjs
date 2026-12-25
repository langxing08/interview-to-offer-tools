// POST /api/feedback/cloud — the paid cloud feedback lane.
// Contract (.shipsite/plan/backend-contract.md): auth required, metered per
// account per 30 days, LLM_API_KEY gate (503 api_key_missing while absent),
// answer logged for at most 7 days then deleted, 30 req/min per session.

import { json, readSession, ensureAccount, rateLimited } from "./session.mjs";

const ROUTE = "feedback/cloud";
const MAX_INPUT_CHARS = 20000;

const PROMPT = [
  "You are a strict but supportive interview coach. Review the candidate's answer to the interview question.",
  "Question: ", "ROLE_PLACEHOLDER",
  "\n\nAnswer: ", "ANSWER_PLACEHOLDER",
  "\n\nScore the answer from 0 to 100 on structure (a clear shape, e.g. STAR), specificity (concrete facts, numbers, own actions) and role_fit (does it fit the role). ",
  "Write 2 to 4 short coaching notes, each one sentence. Rewrite the answer improved: same facts, tighter structure, 120 words or fewer.",
  'Reply with JSON only: {"scores":{"structure":n,"specificity":n,"role_fit":n},"notes":["..."],"improved_answer":"..."}.',
].join("");

async function callModel(env, question, answer, role) {
  const key = env.LLM_API_KEY;
  if (!key) return { ok: false, reason: "api_key_missing" };
  const base = String(env.LLM_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
  const model = env.LLM_MODEL || "gemini-2.0-flash";
  const prompt = PROMPT.replace("ROLE_PLACEHOLDER", role || "the role in the job description").replace("ANSWER_PLACEHOLDER", answer);
  let response;
  try {
    response = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${prompt}\n\nQuestion: ${question}` }] }] }),
    });
  } catch { return { ok: false, reason: "model_unreachable" }; }
  if (!response.ok) return { ok: false, reason: `model_status_${response.status}` };
  let payload;
  try { payload = await response.json(); } catch { return { ok: false, reason: "model_json" }; }
  const text = payload?.candidates?.[0]?.content?.parts?.map((p) => p?.text ?? "").join("") ?? "";
  const raw = text.replace(/^```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, reason: "model_shape" };
  let parsed;
  try { parsed = JSON.parse(raw.slice(start, end + 1)); } catch { return { ok: false, reason: "model_parse" }; }
  const s = parsed?.scores ?? {};
  const scores = { structure: Number(s.structure), specificity: Number(s.specificity), role_fit: Number(s.role_fit) };
  if (!Object.values(scores).every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) return { ok: false, reason: "model_scores" };
  const notes = Array.isArray(parsed?.notes) ? parsed.notes.map((n) => String(n)).filter(Boolean).slice(0, 6) : [];
  const improved = String(parsed?.improved_answer ?? "").slice(0, 8000);
  if (!notes.length || !improved) return { ok: false, reason: "model_content" };
  return { ok: true, data: { scores, notes, improved_answer: improved } };
}

function monthPeriod(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function allowance(db, account) {
  const tier = String(account?.tier ?? "free");
  if (tier === "pro" || tier === "pro-annual") return { total: 120, period: monthPeriod() };
  if (tier === "pass") return { total: 300, period: "pass" };
  return { total: 0, period: monthPeriod() };
}

async function usageCount(db, accountId, period) {
  const row = await db.prepare("SELECT count FROM usage_counters WHERE account_id=? AND route=? AND period=?").bind(accountId, ROUTE, period).first();
  return Number(row?.count ?? 0);
}

export async function handleCloudFeedback(request, env) {
  let pathname = "";
  try { pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/"; } catch { return null; }
  if (pathname !== "/api/feedback/cloud") return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });

  const session = await readSession(request, env.DB);
  if (!session) return json({ error: "auth_required" }, 401);
  if (rateLimited(`fb:${session.id}`, 30)) return json({ error: "rate_limited" }, 429);
  if (!env.LLM_API_KEY) return json({ error: "api_key_missing" }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const question = String(body?.question ?? "").trim();
  const answer = String(body?.answer ?? "").trim();
  const role = String(body?.role ?? "").trim();
  if (!question || !answer) return json({ error: "missing_fields" }, 400);
  if (question.length + answer.length + role.length > MAX_INPUT_CHARS) return json({ error: "input_too_large" }, 413);

  const account = await ensureAccount(env.DB, session.user_sub, session.user_email);
  if (!account) return json({ error: "storage_unavailable" }, 503);
  const { total, period } = await allowance(env.DB, account);
  const usedBefore = await usageCount(env.DB, account.id, period);
  if (total === 0 || usedBefore >= total) return json({ error: "allowance_exceeded" }, 403);

  const result = await callModel(env, question, answer, role);
  if (!result.ok) {
    if (result.reason === "model_unreachable" || result.reason.startsWith("model_status_")) return json({ error: "model_error", detail: result.reason }, 502);
    return json({ error: "model_error", detail: result.reason }, 502);
  }

  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM cloud_feedback_logs WHERE expires_at < ?").bind(nowIso),
    env.DB.prepare(
      "INSERT INTO cloud_feedback_logs (id, account_id, question, answer, feedback_json, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), account.id, question.slice(0, 10000), answer.slice(0, 10000), JSON.stringify(result.data), nowIso, expiresIso),
    env.DB.prepare(
      "INSERT INTO usage_counters (visitor_id, account_id, route, period, count) VALUES (NULL, ?, ?, ?, 1) " +
      "ON CONFLICT (account_id, route, period) DO UPDATE SET count = count + 1",
    ).bind(account.id, ROUTE, period),
  ]);

  const usedAfter = await usageCount(env.DB, account.id, period);
  return json({
    scores: result.data.scores,
    notes: result.data.notes,
    improved_answer: result.data.improved_answer,
    rounds_remaining: Math.max(0, total - usedAfter),
  });
}
