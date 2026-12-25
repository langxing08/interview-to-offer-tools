"use client";

import { useState, type FormEvent } from "react";

/**
 * The contact page's form. Posts to the site's own Worker, which stores the
 * message in D1 and answers whether it was stored; the status line reports
 * that in plain words. Every word comes from lib/ui-strings.ts by key.
 */

type Strings = {
  contactEmailLabel: string;
  contactEmailPlaceholder: string;
  contactEmailHint: string;
  contactMessageLabel: string;
  contactMessagePlaceholder: string;
  contactMessageHint: string;
  contactSend: string;
  contactSending: string;
  contactSent: string;
  contactError: string;
};

type FormState = "idle" | "sending" | "sent" | "error";

export function ContactForm({ t }: { t: Strings }) {
  const [state, setState] = useState<FormState>("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      email: String(data.get("email") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
    };
    setState("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as { stored?: boolean } | null;
      if (response.ok && body?.stored) {
        setState("sent");
        form.reset();
      } else {
        setState("error");
      }
    } catch {
      setState("error");
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact noValidate onSubmit={onSubmit}>
      <div className="instrument-row">
        <label className="instrument-label" htmlFor="contact-email">
          {t.contactEmailLabel}
        </label>
        <input
          id="contact-email"
          className="ss-field"
          type="email"
          name="email"
          autoComplete="email"
          placeholder={t.contactEmailPlaceholder}
          maxLength={300}
          required
        />
        <p className="instrument-hint">{t.contactEmailHint}</p>
      </div>
      <div className="instrument-row">
        <label className="instrument-label" htmlFor="contact-message">
          {t.contactMessageLabel}
        </label>
        <textarea
          id="contact-message"
          className="ss-field instrument-textarea"
          name="message"
          rows={7}
          placeholder={t.contactMessagePlaceholder}
          maxLength={10000}
          required
        />
        <p className="instrument-hint">{t.contactMessageHint}</p>
      </div>
      <div className="contact-form-foot">
        <button
          type="submit"
          className="ss-primary"
          disabled={state === "sending"}
          aria-busy={state === "sending" || undefined}
        >
          {state === "sending" ? t.contactSending : t.contactSend}
        </button>
        <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
          {state === "sent" ? t.contactSent : state === "error" ? t.contactError : ""}
        </p>
      </div>
    </form>
  );
}
