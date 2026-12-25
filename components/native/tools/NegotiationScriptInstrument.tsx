"use client";

import { useRef, useState, type FormEvent } from "react";
import { track } from "@/lib/shipsite-events";
import { uiStringsFor } from "@/lib/ui-strings";
import { buildNegotiationScript, formatAmount, parseAmount } from "@/lib/tools/negotiation-script";

type Strings = ReturnType<typeof uiStringsFor>;
type NegotiationScript = ReturnType<typeof buildNegotiationScript>;

// The site's own example numbers, sitting editable in the fields like every
// input on the card. A visitor replaces them with theirs; the badge says so.
const SAMPLE_CURRENT = "95000";
const SAMPLE_TARGET = "110000";
const SAMPLE_LEVERAGE = "led a team of five";

/**
 * negotiation-script — the /salary-negotiation-tool/ instrument, in the same
 * green card as the practice tools. Two amounts and a leverage note in; a
 * spoken script out. Pure, local, instant: the whole job is one paste away.
 */
export function NegotiationScriptInstrument({ t }: { t: Strings }) {
  const [current, setCurrent] = useState(SAMPLE_CURRENT);
  const [target, setTarget] = useState(SAMPLE_TARGET);
  const [leverage, setLeverage] = useState(SAMPLE_LEVERAGE);
  const [script, setScript] = useState<NegotiationScript | null>(null);
  const [error, setError] = useState<{ message: string; fix: string } | null>(null);
  const currentRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<HTMLInputElement>(null);

  const ready = current.trim().length > 0 && target.trim().length > 0;

  function run(event: FormEvent) {
    event.preventDefault();
    if (!current.trim() || !target.trim()) {
      setError({ message: t.negErrorEmpty, fix: t.negErrorEmptyFix });
      track("task_error", { capability: "negotiation-script", reason: "empty_input" });
      if (!current.trim()) currentRef.current?.focus();
      else targetRef.current?.focus();
      return;
    }
    const currentAmount = parseAmount(current);
    const targetAmount = parseAmount(target);
    if (currentAmount === null || targetAmount === null) {
      setError({ message: t.negErrorBadAmount, fix: t.negErrorBadAmountFix });
      track("task_error", { capability: "negotiation-script", reason: "bad_amount" });
      return;
    }
    setError(null);
    track("task_start", { capability: "negotiation-script" });
    setScript(buildNegotiationScript(currentAmount, targetAmount, leverage.trim()));
    track("task_complete", { capability: "negotiation-script" });
  }

  return (
    <div
      className="instrument rehearsal"
      data-capability="negotiation-script"
      data-operation="tool-spec"
      data-state={error ? "error" : script ? "success" : "idle"}
    >
      <form noValidate onSubmit={run}>
        <div className="amount-pair">
          <div>
            <label className="instrument-label" htmlFor="neg-current">
              {t.negCurrentLabel}
            </label>
            <input
              id="neg-current"
              ref={currentRef}
              className="ss-field"
              data-tool-input="current-offer"
              data-shipsite-sample=""
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={t.negCurrentPlaceholder}
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          </div>
          <div>
            <label className="instrument-label" htmlFor="neg-target">
              {t.negTargetLabel}
            </label>
            <input
              id="neg-target"
              ref={targetRef}
              className="ss-field"
              data-tool-input="target-salary"
              data-shipsite-sample=""
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={t.negTargetPlaceholder}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
          </div>
        </div>
        <label className="instrument-label" htmlFor="neg-leverage">
          {t.negLeverageLabel}
        </label>
        <input
          id="neg-leverage"
          className="ss-field"
          data-tool-input="leverage"
          type="text"
          autoComplete="off"
          placeholder={t.negLeveragePlaceholder}
          value={leverage}
          onChange={(event) => setLeverage(event.target.value)}
        />
        <p className="sample-note" data-shipsite-sample="note">
          {t.negSampleBadge}
        </p>
        <div className="capability-actions">
          <button
            type="submit"
            className="ss-primary primary"
            data-jtbd-action="generate"
            aria-describedby={ready ? undefined : "neg-notready-hint"}
          >
            {ready ? t.negActionReady : t.negActionNotReady}
          </button>
          {!ready ? (
            <p className="instrument-hint" id="neg-notready-hint">
              {t.negNotReadyHint}
            </p>
          ) : null}
        </div>
        {error ? (
          <div className="instrument-error" role="alert">
            <strong>{error.message}</strong>
            <span>{error.fix}</span>
          </div>
        ) : null}
        <p className="privacy-line">{t.privacyLine}</p>
      </form>
      {script ? (
        <section className="instrument-result" aria-live="polite">
          <div className="tool-output" data-tool-output="">
            <h3 className="result-title">{t.negResultTitle}</h3>
            <p className="result-lead">
              {t.negGapLead.replace("{gap}", formatAmount(script.gap)).replace(
                "{percent}",
                `${Math.round(script.gapPercent)}%`,
              )}
            </p>
            <div className="result-prose">
              <div className="script-part">
                <h4>{t.negOpeningTitle}</h4>
                <p>{script.opening}</p>
              </div>
              <div className="script-part">
                <h4>{t.negCounterTitle}</h4>
                <p>{script.counter}</p>
              </div>
              <div className="script-part">
                <h4>{t.negJustifyTitle}</h4>
                <ul>
                  {script.justification.map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="script-part">
                <h4>{t.negFallbackTitle}</h4>
                <p>{script.fallback}</p>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
