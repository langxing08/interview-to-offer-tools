// /api/pay/* — the plan's pay routes on Waffo (the owner's payment platform).
// Preview charges with the PAYMENT_TEST_* keys against this site's own test
// store (WAFFO_STORE_ID); production charges with the live PAYMENT_* keys and
// a live store recorded under [env.production.vars] at go-live. The mode is
// chosen by the environment, never by which keys happen to be present.
//
// Flow (owner-accounts.md): buy needs sign-in unless the site says otherwise;
// the order row is persisted before the redirect; the return route verifies
// the settled payment server-side before granting; the signed webhook is the
// second path in and grants atomically and idempotently by provider order id
// + store + mode; the portal serves cancellation for subscription buyers.
// Unrelated or mismatched events are acknowledged without side effects.

import { WaffoPancake } from "@waffo/pancake-ts";
import { json, readSession, ensureAccount, wantsHtml, rateLimited, clientKey, originOf } from "./session.mjs";

export const TIERS = {
  "pro": { label: "Pro", amountUsd: 12, billingPeriod: "monthly", cloudRoundsPerMonth: 120 },
  "pro-annual": { label: "Pro annual", amountUsd: 120, billingPeriod: "annual", cloudRoundsPerMonth: 120 },
  "interview-pass": { label: "Interview Pass", amountUsd: 19, billingPeriod: "onetime", cloudRoundsTotal: 300, days: 30 },
};

// Limits per tier, keyed to the pricing contract (.shipsite/plan/pricing.md §3).
// /api/pay/plan returns these per tier in `plans`; the page never keeps its own copy.
const PLAN_LIMITS = {
  "free": { feedback_rounds_per_month: 30, feedback_lane: "device" },
  "pro": { cloud_feedback_rounds_per_month: 120, pdf_export: true, ad_free: true },
  "pro-annual": { cloud_feedback_rounds_per_month: 120, pdf_export: true, ad_free: true },
  "interview-pass": { cloud_feedback_rounds_total: 300, days: 30, pdf_export: true, ad_free: true },
};

function keysFor(env) {
  const test = Boolean(env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY);
  const live = Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY);
  return { test, live };
}

function activeKeys(env) {
  const keys = keysFor(env);
  if (env.SHIPSITE_ENVIRONMENT === "preview") return keys.test ? { merchantId: env.PAYMENT_TEST_MERCHANT_ID, privateKey: env.PAYMENT_TEST_PRIVATE_KEY, mode: "test" } : null;
  return keys.live ? { merchantId: env.PAYMENT_MERCHANT_ID, privateKey: env.PAYMENT_PRIVATE_KEY, mode: "live" } : null;
}

function clientFor(env, keys) {
  return new WaffoPancake({ merchantId: keys.merchantId, privateKey: keys.privateKey });
}

function productIdFor(env, tier) {
  let products = {};
  try { products = JSON.parse(env.WAFFO_PRODUCTS ?? "{}") || {}; } catch { products = {}; }
  const id = products[tier];
  return typeof id === "string" && id.startsWith("PROD_") ? id : null;
}

// The page the buyer pressed buy on: `from` param first, then Referer; only a
// same-site relative path without /api/ or // survives, else /pricing/.
function keptPathOf(request, url) {
  const from = url.searchParams.get("from");
  if (from && from.startsWith("/") && !from.startsWith("//") && !from.startsWith("/api/")) return from;
  try {
    const ref = new URL(request.headers.get("referer") ?? "");
    if (ref.origin === new URL(url).origin) {
      const p = ref.pathname + ref.search;
      if (p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/api/")) return p;
    }
  } catch { /* no referer */ }
  return "/pricing/";
}

function isCrawler(request) {
  return /(bot|crawler|spider|slurp|bingpreview|facebookexternalhit|linkedinbot|embedly|quora link preview)/i.test(request.headers.get("user-agent") ?? "");
}

function monthPeriod(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Latest paid order -> the tier it grants and until when.
async function activeTier(db, accountId) {
  const rows = await db.prepare(
    "SELECT plan, billing_period, created_at FROM pay_orders WHERE account_id=? AND status='paid' ORDER BY created_at DESC LIMIT 5",
  ).bind(accountId).all();
  const now = Date.now();
  for (const row of rows?.results ?? []) {
    const start = Date.parse(String(row.created_at));
    if (!Number.isFinite(start)) continue;
    const span = row.plan === "interview-pass" ? TIERS["interview-pass"].days * 24 * 3600 * 1000
      : row.billing_period === "annual" ? 365 * 24 * 3600 * 1000
      : 31 * 24 * 3600 * 1000;
    if (start + span >= now) {
      return {
        tier: String(row.plan),
        renewsAt: row.plan === "interview-pass" || row.billing_period === "annual" ? new Date(start + span).toISOString() : null,
        start: row.created_at,
        billingPeriod: String(row.billing_period ?? ""),
      };
    }
  }
  return { tier: "free", renewsAt: null, start: null, billingPeriod: "" };
}

async function roundsState(db, account) {
  const tier = String(account?.tier ?? "free");
  let total = 0;
  let period = monthPeriod();
  if (tier === "pro" || tier === "pro-annual") total = 120;
  else if (tier === "interview-pass") { total = 300; period = "pass"; }
  if (!total || !db || !account) return { total: 0, used: 0, remaining: 0, period };
  const row = await db.prepare("SELECT count FROM usage_counters WHERE account_id=? AND route='feedback/cloud' AND period=?").bind(account.id, period).first();
  const used = Number(row?.count ?? 0);
  return { total, used: Math.min(used, total), remaining: Math.max(0, total - used), period };
}

function allowancesOf(state) {
  return { feedback_rounds_total: state.total, feedback_rounds_remaining: state.remaining, period: state.period };
}

function plansResponse() {
  return Object.fromEntries(Object.entries(TIERS).map(([id, tier]) => [id, {
    label: tier.label,
    price: { usd: tier.amountUsd, billingPeriod: tier.billingPeriod },
    limits: PLAN_LIMITS[id],
  }]));
}

// The single atomic idempotent grant, shared by return and webhook, keyed by
// provider order id + store + mode. Amount and tier bindings are checked
// against the contract before anything is written; an already-paid order is a
// duplicate, not a second grant. D1 batch = one transaction.
export async function grantPaidOrder(db, { providerOrderId, orderRef, storeId, mode, plan, amountUsd, accountIdFallback }) {
  if (!db || !providerOrderId) return { ignored: "missing_order" };
  if (!TIERS[plan]) return { ignored: "unknown_plan" };
  const expected = TIERS[plan].amountUsd;
  if (!Number.isFinite(amountUsd) || Math.abs(amountUsd - expected) > 0.01) return { mismatch: true, expected, got: amountUsd };
  const existing = orderRef
    ? await db.prepare("SELECT id, status, account_id, plan, store_id, mode FROM pay_orders WHERE id=? AND mode=?").bind(orderRef, mode).first()
    : null;
  const byOrder = await db.prepare("SELECT id, status, account_id, plan, store_id, mode FROM pay_orders WHERE provider_order_id=? AND store_id=? AND mode=?").bind(providerOrderId, storeId ?? "", mode).first();
  const row = existing ?? byOrder ?? null;
  if (row && row.plan !== plan) return { mismatch: true, orderPlan: row.plan, eventPlan: plan };
  if (row?.status === "paid") return { duplicate: true, accountId: row.account_id };
  const accountId = accountIdFallback ?? row?.account_id ?? null;
  const now = new Date().toISOString();
  const statements = row
    ? [db.prepare("UPDATE pay_orders SET status='paid', amount_usd=?, provider_order_id=?, store_id=?, mode=? WHERE id=? AND status<>'paid'")
        .bind(amountUsd, providerOrderId, storeId ?? "", mode, row.id)]
    : [db.prepare(
        "INSERT INTO pay_orders (id, account_id, plan, amount_usd, currency, billing_period, status, provider_order_id, store_id, mode, created_at) VALUES (?, ?, ?, ?, 'USD', ?, 'paid', ?, ?, ?, ?)",
      ).bind(orderRef ?? crypto.randomUUID(), accountId, plan, amountUsd, TIERS[plan].billingPeriod, providerOrderId, storeId ?? "", mode, now)];
  if (accountId) statements.push(db.prepare("UPDATE accounts SET tier=? WHERE id=?").bind(plan, accountId));
  await db.batch(statements);
  return { granted: true, accountId, plan };
}

// Server-side retrieval of the settled checkout, with this environment's own
// credentials. Used by the return route so fulfillment never depends on the
// webhook alone.
// graphql-guide.md §5: payments are looked up by the merchant business
// reference this Worker put on the checkout session (orderMerchantExternalId =
// our order id). `status: "succeeded"` is the settled state.
async function retrieveOrder(env, keys, merchantRef) {
  const client = clientFor(env, keys);
  const result = await client.graphql.query({
    query: `query ($ref: String!) {
      payments(filter: { orderMerchantExternalId: { eq: $ref } }) {
        id orderId status orderMerchantExternalId
        snapshotAmountDetails { currency total }
      }
    }`,
    variables: { ref: merchantRef },
  });
  if (result?.errors?.length) throw new Error(String(result.errors[0]?.message ?? "graphql_error").slice(0, 200));
  const nodes = result?.data?.payments ?? [];
  const node = Array.isArray(nodes) ? nodes[0] : null;
  if (!node) return null;
  const paid = String(node.status ?? "").toLowerCase() === "succeeded";
  const amount = Number(node.snapshotAmountDetails?.total ?? NaN);
  return {
    providerOrderId: String(node.orderId ?? node.id ?? ""),
    paid,
    amountUsd: Number.isFinite(amount) ? amount : null,
  };
}

export async function handlePayPlan(request, env) {
  let url;
  try { url = new URL(request.url); } catch { return null; }
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  if (!pathname.startsWith("/api/pay/")) return null;
  const route = pathname.slice("/api/pay/".length);
  const origin = originOf(request);

  if (route === "status") {
    const keys = keysFor(env);
    const bound = env.SHIPSITE_ENVIRONMENT === "preview" ? keys.test : keys.live;
    let products = {};
    try { products = JSON.parse(env.WAFFO_PRODUCTS ?? "{}") || {}; } catch { products = {}; }
    return json({
      keysBound: bound,
      mode: bound ? (env.SHIPSITE_ENVIRONMENT === "preview" ? "test" : "live") : "setup",
      project: env.SHIPSITE_PROJECT_ID ?? "",
      products,
      store: env.WAFFO_STORE_ID ?? "",
    });
  }

  if (route === "plan") {
    if (rateLimited(`plan:${clientKey(request)}`, 60)) return json({ error: "rate_limited" }, 429);
    const sessionId = url.searchParams.get("session_id");
    if (sessionId && env.DB) {
      const order = await env.DB.prepare("SELECT plan, status, provider_order_id FROM pay_orders WHERE provider_session_id=? OR provider_order_id=? OR id=? ORDER BY created_at DESC LIMIT 1")
        .bind(sessionId, sessionId, sessionId).first();
      const granted = order && order.status === "paid";
      return json({ status: granted ? "active" : (order ? String(order.status) : "pending"), plan: granted ? String(order.plan) : null, paid: granted === true });
    }
    const session = await readSession(request, env.DB);
    if (!session) {
      const free = roundsState(null, null);
      return json({
        paid: false, plan: "free", tier: "free", status: "active",
        limits: PLAN_LIMITS.free, used: { feedback_rounds: free.used },
        allowances: allowancesOf(free), renews_at: null,
        plans: plansResponse(),
      });
    }
    const account = await ensureAccount(env.DB, session.user_sub, session.user_email);
    if (!account) return json({ error: "storage_unavailable" }, 503);
    const active = await activeTier(env.DB, account.id);
    const state = await roundsState(env.DB, account);
    return json({
      paid: active.tier !== "free",
      plan: active.tier, tier: active.tier, status: "active",
      limits: PLAN_LIMITS[active.tier] ?? PLAN_LIMITS.free,
      used: { feedback_rounds: state.used },
      allowances: allowancesOf(state),
      renews_at: active.renewsAt,
      plans: plansResponse(),
    });
  }

  if (route === "checkout") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    if (isCrawler(request)) return json({ error: "forbidden" }, 403);
    const keys = activeKeys(env);
    const storeId = env.WAFFO_STORE_ID;
    if (!keys || !storeId) return json({ error: "payment_not_configured" }, 503);
    const planId = url.searchParams.get("plan");
    const tier = TIERS[planId ?? ""];
    if (!tier) return json({ error: "unknown_plan" }, 400);
    const productId = productIdFor(env, planId);
    if (!productId) return json({ error: "payment_not_configured" }, 503);
    if (rateLimited(`checkout:${clientKey(request)}`, 10)) return json({ error: "rate_limited" }, 429);
    const session = await readSession(request, env.DB);
    if (!session) {
      const self = pathname + (url.search || "");
      if (wantsHtml(request)) return Response.redirect(`${origin}/api/auth/google/start?return=${encodeURIComponent(self)}`, 302);
      return json({ error: "auth_required" }, 401);
    }
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);
    const account = await ensureAccount(env.DB, session.user_sub, session.user_email);
    if (!account) return json({ error: "storage_unavailable" }, 503);
    const kept = keptPathOf(request, url);
    const mode = keys.mode;
    const orderId = crypto.randomUUID();
    let created;
    try {
      const client = clientFor(env, keys);
      created = await client.checkout.authenticated.create({
        buyerIdentity: account.google_sub,
        productId,
        currency: "USD",
        buyerEmail: account.email || undefined,
        successUrl: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
        expiresInSeconds: 3600,
        metadata: {
          shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
          shipsite_tier_id: planId,
          shipsite_mode: mode,
          shipsite_order_ref: orderId,
        },
        orderMerchantExternalId: orderId,
      });
    } catch (error) {
      return json({ error: "checkout_failed", detail: String(error?.message ?? error).slice(0, 200) }, 502);
    }
    // Persist the opaque order bound to the buyer, project, store, tier,
    // period and approved amount before the buyer leaves for the provider.
    await env.DB.prepare(
      "INSERT INTO pay_orders (id, account_id, plan, amount_usd, currency, billing_period, status, provider_session_id, store_id, mode, created_at) VALUES (?, ?, ?, ?, 'USD', ?, 'pending', ?, ?, ?, ?)",
    ).bind(orderId, account.id, planId, tier.amountUsd, tier.billingPeriod, created.sessionId, storeId, mode, new Date().toISOString()).run();
    if (wantsHtml(request)) return Response.redirect(created.checkoutUrl, 302);
    return json({ url: created.checkoutUrl, sessionId: created.sessionId, order: orderId });
  }

  if (route === "portal") {
    const keys = activeKeys(env);
    if (!keys || !env.WAFFO_STORE_ID) return json({ error: "payment_not_configured" }, 503);
    const session = await readSession(request, env.DB);
    if (!session) {
      if (wantsHtml(request)) return Response.redirect(`${origin}/api/auth/google/start?return=${encodeURIComponent(pathname)}`, 302);
      return json({ error: "auth_required" }, 401);
    }
    const account = await ensureAccount(env.DB, session.user_sub, session.user_email);
    if (!account) return json({ error: "storage_unavailable" }, 503);
    let portalUrl = "";
    try {
      const client = clientFor(env, keys);
      const link = await client.auth.createCustomerPortalLink({ storeId: env.WAFFO_STORE_ID, buyerIdentity: account.google_sub });
      portalUrl = String(link?.portalUrl ?? "");
    } catch (error) {
      return json({ error: "portal_failed", detail: String(error?.message ?? error).slice(0, 200) }, 502);
    }
    if (!portalUrl) return json({ error: "portal_failed" }, 502);
    if (wantsHtml(request)) return Response.redirect(portalUrl, 302);
    return json({ url: portalUrl });
  }

  if (route === "return") {
    const session = await readSession(request, env.DB);
    if (!session || !env.DB) return Response.redirect(`${origin}/pricing/`, 302);
    const sessionId = url.searchParams.get("session_id") ?? "";
    if (!sessionId) return Response.redirect(`${origin}/pricing/`, 302);
    const order = await env.DB.prepare("SELECT id, account_id, plan, status, store_id, mode FROM pay_orders WHERE provider_session_id=? ORDER BY created_at DESC LIMIT 1").bind(sessionId).first();
    if (!order) return Response.redirect(`${origin}/pricing/?checkout=pending`, 302);
    const accountId = (await env.DB.prepare("SELECT id, google_sub FROM accounts WHERE id=?").bind(order.account_id).first())?.google_sub;
    if (!accountId || accountId !== session.user_sub) return Response.redirect(`${origin}/pricing/?checkout=failed`, 302);
    const canceled = url.searchParams.get("canceled") === "1" || url.searchParams.get("status") === "canceled";
    const kept = keptPathOf(request, url);
    if (order.status === "paid") return Response.redirect(`${origin}${kept}${kept.includes("?") ? "&" : "?"}checkout=success`, 302);
    if (canceled) {
      await env.DB.prepare("UPDATE pay_orders SET status='canceled' WHERE id=? AND status='pending'").bind(order.id).run();
      return Response.redirect(`${origin}${kept}${kept.includes("?") ? "&" : "?"}checkout=canceled&plan=${encodeURIComponent(String(order.plan))}`, 302);
    }
    // Verify the settled payment with this environment's own credentials and
    // grant through the same atomic path the webhook uses. A pending or
    // unverifiable checkout stays ungranted.
    try {
      const keys = activeKeys(env);
      const found = keys ? await retrieveOrder(env, keys, String(order.id)) : null;
      if (found?.paid && found.providerOrderId) {
        const result = await grantPaidOrder(env.DB, {
          providerOrderId: found.providerOrderId,
          orderRef: order.id,
          storeId: String(order.store_id ?? env.WAFFO_STORE_ID ?? ""),
          mode: String(order.mode ?? keys.mode),
          plan: String(order.plan),
          // Only the provider-confirmed total settles this order; a snapshot
          // without an amount stays pending.
          amountUsd: found.amountUsd ?? NaN,
        });
        if (result.granted || result.duplicate) return Response.redirect(`${origin}${kept}${kept.includes("?") ? "&" : "?"}checkout=success`, 302);
      }
    } catch { /* retrieval unavailable: stay pending, the page keeps polling */ }
    return Response.redirect(`${origin}${kept}${kept.includes("?") ? "&" : "?"}checkout=pending`, 302);
  }

  if (route === "webhook") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    if (!env.DB) return json({ error: "db_missing" }, 503);
    const keys = activeKeys(env);
    if (!keys) return json({ error: "webhook_verification_unavailable" }, 503);
    const raw = await request.text();
    let event;
    try {
      const client = clientFor(env, keys);
      // verify() is synchronous: it parses the envelope and checks the
      // `X-Waffo-Signature` header value against Waffo's public key for the
      // environment's own mode (test on the preview, prod on production).
      event = client.webhooks.verify(raw, request.headers.get("X-Waffo-Signature"), {
        environment: keys.mode === "test" ? "test" : "prod",
      });
    } catch (error) {
      return json({ error: "invalid_signature", detail: String(error?.message ?? error).slice(0, 120) }, 400);
    }
    const kind = String(event?.eventType ?? "");
    const data = event?.data ?? {};
    const meta = data.orderMetadata ?? {};
    // A signed event proves the account, not this project: the session's own
    // project metadata must match before any grant.
    if (env.SHIPSITE_PROJECT_ID && meta.shipsite_project_id && meta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return json({ received: true, foreign_project: true });
    const orderId = String(data.orderId ?? "");
    const orderRef = String(data.orderMerchantExternalId ?? meta.shipsite_order_ref ?? "");
    if (!orderId && !orderRef) return json({ received: true });
    const storeId = String(event?.storeId ?? "");
    // A payment charged in another store never grants here: check the row we
    // saved at checkout when the event carries a store id.
    if (storeId) {
      const known = await env.DB.prepare("SELECT store_id, status, created_at FROM pay_orders WHERE provider_order_id=?1 OR id=?1").bind(orderId || orderRef).first();
      if (known && String(known.store_id ?? "") && known.store_id !== storeId) return json({ received: true, foreign_store: true });
    }
    // Deduplicate provider retries by the event id before anything is granted
    // or touched: a redelivered subscription.payment_succeeded must not extend
    // a subscription twice.
    const dedupeKey = String(event?.eventId ?? event?.id ?? "");
    if (dedupeKey) {
      const inserted = await env.DB.prepare(
        "INSERT INTO pay_webhook_events (id, event_type, received_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING id",
      ).bind(dedupeKey, kind, new Date().toISOString()).first();
      if (!inserted) return json({ received: true, duplicate_event: true });
    }
    if (kind === "refund.succeeded") {
      await env.DB.prepare("UPDATE pay_orders SET status='refunded' WHERE provider_order_id=?1 AND status='paid'").bind(orderId).run();
      await env.DB.prepare("UPDATE pay_orders SET status='refunded' WHERE id=?1 AND status='paid'").bind(orderRef).run();
      return json({ received: true });
    }
    // Payment events: a one-time order's first payment, and a subscription's
    // first payment or each renewal charge. The grant checks the amount the
    // channel actually charged (chargedAmount, a display string) against the
    // contract before anything is written.
    const chargedText = typeof data.chargedAmount === "string" ? data.chargedAmount.trim() : "";
    const charged = chargedText === "" ? NaN : Number(chargedText);
    let result = null;
    if (kind === "order.completed" || kind === "subscription.payment_succeeded") {
      if (!Number.isFinite(charged)) return json({ received: true, no_amount: true });
      result = await grantPaidOrder(env.DB, {
        providerOrderId: orderId || orderRef,
        orderRef: orderRef || null,
        storeId,
        mode: keys.mode,
        plan: String(meta.shipsite_tier_id ?? ""),
        amountUsd: charged,
        accountIdFallback: null,
      });
    } else if (kind === "checkout.completed" || kind === "subscription.activated") {
      // A terminal one-page session event (v2 sessions carry no merchant
      // metadata) or an activation without the charged amount: settle through
      // the same server-side retrieval the return route uses, never on the
      // event's word alone.
      const row = kind === "checkout.completed"
        ? await env.DB.prepare("SELECT id, plan, status, store_id, mode FROM pay_orders WHERE provider_session_id=? ORDER BY created_at DESC LIMIT 1").bind(String(data.sessionId ?? "")).first()
        : await env.DB.prepare("SELECT id, plan, status, store_id, mode FROM pay_orders WHERE provider_order_id=? OR id=? ORDER BY created_at DESC LIMIT 1").bind(orderId, orderRef).first();
      if (!row || row.status === "paid") return json({ received: true });
      const found = await retrieveOrder(env, keys, String(row.id));
      if (!found?.paid || !found.providerOrderId) return json({ received: true, not_settled: true });
      result = await grantPaidOrder(env.DB, {
        providerOrderId: found.providerOrderId,
        orderRef: String(row.id),
        storeId: String(row.store_id ?? ""),
        mode: String(row.mode ?? keys.mode),
        plan: String(row.plan),
        amountUsd: found.amountUsd ?? NaN,
      });
    } else {
      return json({ received: true });
    }
    // A renewal charge arrives with a new payment against the same subscription
    // order: extend the entitlement by starting its window at this charge.
    if (result.duplicate && kind === "subscription.payment_succeeded") {
      await env.DB.prepare("UPDATE pay_orders SET created_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE provider_order_id=?1 AND status='paid'").bind(orderId).run();
    }
    return json({ received: true, ...(result.mismatch ? { mismatch: true } : {}), ...(result.ignored ? { ignored: result.ignored } : {}) });
  }

  return null;
}
