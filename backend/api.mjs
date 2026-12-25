// Single /api dispatcher mounted in worker.mjs before the asset layer.
// The platform kit (lib/shipsite-auth.mjs, lib/shipsite-relay.mjs) is mounted
// first in worker.mjs itself; this dispatcher serves the site's own routes.

import { handleCloudFeedback } from "./cloud-feedback.mjs";
import { handlePayPlan } from "./payments.mjs";
import { handleContact } from "./contact.mjs";
import { handleEvents } from "./events.mjs";
import { json, wantsHtml, originOf } from "./session.mjs";

export async function handleApi(request, env) {
  let pathname = "";
  try { pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/"; } catch { return null; }
  if (!pathname.startsWith("/api/")) return null;
  for (const handler of [handleCloudFeedback, handlePayPlan, handleContact, handleEvents]) {
    const response = await handler(request, env);
    if (response) return response;
  }
  // A visitor opening an unknown backend address gets the site, not raw JSON.
  if (wantsHtml(request)) return Response.redirect(`${originOf(request)}/`, 302);
  return json({ error: "not_found" }, 404);
}
