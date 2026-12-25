"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { track } from "@/lib/shipsite-events";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import {
  buildMockRound,
  scoreAnswer,
  type AnswerFeedback,
  type RoundType,
} from "@/lib/tools/mock-interview";

type Strings = ReturnType<typeof uiStringsFor>;

/** The interview instrument behind /ai-mock-interview/: the site's real
 * practice round. Role + round type in; the six questions come out one at a
 * time with a timer on each; every spoken answer is scored on the three named
 * axes with written feedback. All of it runs on the device. */
export function MockInterviewInstrument({
  t,
  upgrade,
}: {
  t: Strings;
  upgrade?: { title: string; button: string; terms: string; href: string; product: string; offer?: string };
}) {
  const [phase, setPhase] = useState<"idle" | "working" | "round" | "complete">("idle");
  const [role, setRole] = useState("");
  const [roundType, setRoundType] = useState<RoundType>("behavioral");
  const [questions, setQuestions] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [answer, setAnswer] = useState("");
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [error, setError] = useState<{ message: string; fix: string } | null>(null);
  const [answerError, setAnswerError] = useState<{ message: string; fix: string } | null>(null);
  const scored = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // The per-question clock: it runs while a round is open and resets with
  // each new question.
  useEffect(() => {
    if (phase !== "round") return;
    const clock = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(clock);
  }, [phase, current]);

  const roleReady = role.trim().length > 0;
  const answerReady = answer.trim().length > 0;

  function start(event: FormEvent) {
    event.preventDefault();
    const name = role.trim();
    if (!name) {
      setError({ message: t.miErrorEmptyRole, fix: t.miErrorEmptyRoleFix });
      track("task_error", { capability: "mock-interview", reason: "empty_role" });
      return;
    }
    setError(null);
    setPhase("working");
    track("task_start", { capability: "mock-interview" });
    timers.current.push(
      setTimeout(() => {
        setQuestions(buildMockRound(roundType).questions);
        setCurrent(0);
        setSeconds(0);
        setAnswer("");
        setFeedback(null);
        setPhase("round");
      }, 800),
    );
  }

  function giveFeedback(event: FormEvent) {
    event.preventDefault();
    if (checking) return;
    const text = answer.trim();
    if (!text) {
      setAnswerError({ message: t.miAnswerError, fix: t.miAnswerErrorFix });
      return;
    }
    setAnswerError(null);
    setChecking(true);
    setFeedback(null);
    timers.current.push(
      setTimeout(() => {
        setFeedback(scoreAnswer(text, questions[current], role.trim()));
        setChecking(false);
        scored.current += 1;
      }, 500),
    );
  }

  function nextQuestion() {
    if (current + 1 >= questions.length) {
      setPhase("complete");
      track("task_complete", { capability: "mock-interview" });
      return;
    }
    setCurrent((c) => c + 1);
    setAnswer("");
    setFeedback(null);
    setSeconds(0);
  }

  function newRound() {
    setPhase("idle");
    setQuestions([]);
    setCurrent(0);
    setAnswer("");
    setFeedback(null);
    setSeconds(0);
    scored.current = 0;
  }

  const shown = questions.slice(0, current + 1);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div
      className="instrument rehearsal mock"
      data-capability="mock-interview"
      data-operation="tool-spec"
      data-state={error ? "error" : phase}
    >
      {phase === "idle" || phase === "working" ? (
        <form noValidate onSubmit={start}>
          <div className="instrument-fields">
            <label className="instrument-label" htmlFor="mock-role">
              {t.miRoleLabel}
            </label>
            <input
              id="mock-role"
              className="ss-field"
              data-tool-input="target-role"
              type="text"
              placeholder={t.miRolePlaceholder}
              value={role}
              onChange={(event) => setRole(event.target.value)}
            />
            <div className="instrument-fields-row">
              <label className="instrument-mini" htmlFor="mock-round-type">
                {t.miRoundLabel}
              </label>
              <select
                id="mock-round-type"
                className="ss-field instrument-select"
                data-tool-input="round-type"
                value={roundType}
                onChange={(event) => setRoundType(event.target.value as RoundType)}
              >
                <option value="behavioral">{t.miRoundBehavioral}</option>
                <option value="technical">{t.miRoundTechnical}</option>
                <option value="final">{t.miRoundFinal}</option>
              </select>
            </div>
          </div>
          <div className="capability-actions">
            <button
              type="submit"
              className="ss-primary primary"
              data-jtbd-action="start-mock-interview"
              aria-disabled={roleReady ? undefined : "true"}
              aria-describedby={roleReady ? undefined : "mock-notready-hint"}
            >
              {roleReady ? t.miStartReady : t.miStartNotReady}
            </button>
            {!roleReady ? (
              <p className="instrument-hint" id="mock-notready-hint">
                {t.miStartNotReadyHint}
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
      ) : null}

      {phase === "working" ? (
        <div className="mock-working">
          <p
            className="mock-progress"
            role="progressbar"
            data-progressbar=""
            data-progress-state="working"
            aria-label={t.miWorking}
          >
            <span className="mock-progress-bar" />
          </p>
          <p className="mock-working-line">{t.miWorking}</p>
          <p className="mock-working-words">{t.miProgressInWords}</p>
        </div>
      ) : null}

      {phase === "round" ? (
        <div className="tool-output" data-tool-output="">
          <p className="result-lead">
            {formatMessage(t.miQuestionOf, { current: current + 1, total: questions.length })}
            <span className="mock-clock">
              <span className="mock-clock-label">{t.miTimerLabel}</span>{" "}
              <span data-mock-timer="">{clock}</span>
            </span>
          </p>
          <ol className="qlist mock-questions">
            {shown.map((question, index) => (
              <li
                key={index}
                data-tool-questions=""
                className={index === current ? "mock-current" : undefined}
                aria-current={index === current ? "step" : undefined}
              >
                {question}
              </li>
            ))}
          </ol>
          <form noValidate onSubmit={giveFeedback}>
            <label className="instrument-label" htmlFor="mock-answer">
              {t.miAnswerLabel}
            </label>
            <textarea
              id="mock-answer"
              className="instrument-textarea ss-field"
              data-tool-input="answer"
              rows={5}
              placeholder={t.miAnswerPlaceholder}
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
            />
            <div className="capability-actions">
              <button
                type="submit"
                className="ss-primary primary"
                data-jtbd-action="mock-feedback"
                aria-disabled={answerReady ? undefined : "true"}
                aria-describedby={answerReady ? undefined : "mock-answer-hint"}
              >
                {answerReady ? t.miAnswerAction : t.miAnswerNotReady}
              </button>
            </div>
          </form>
          <div className="mock-feedback" aria-live="polite">
            {checking ? <p className="mock-checking">{t.miFeedbackWorking}</p> : null}
            {feedback && !checking ? (
              <>
                <h4>{t.miFeedbackTitle}</h4>
                <p className="result-note">{t.miFeedbackLead}</p>
                <div className="axis" data-mock-axis="structure" data-verdict={feedback.structureVerdict}>
                  <span className="axis-name">{t.miStructure}</span>
                  <span className="axis-score">{feedback.structure}</span>
                  <span className="axis-bar" aria-hidden="true">
                    <span className="axis-fill" style={{ width: `${feedback.structure}%` }} />
                  </span>
                  <p className="axis-word">
                    {feedback.structureVerdict === "good" ? t.miStructureGood : t.miStructureFix}
                  </p>
                </div>
                <div className="axis" data-mock-axis="specificity" data-verdict={feedback.specificityVerdict}>
                  <span className="axis-name">{t.miSpecificity}</span>
                  <span className="axis-score">{feedback.specificity}</span>
                  <span className="axis-bar" aria-hidden="true">
                    <span className="axis-fill" style={{ width: `${feedback.specificity}%` }} />
                  </span>
                  <p className="axis-word">
                    {feedback.specificityVerdict === "good" ? t.miSpecificityGood : t.miSpecificityFix}
                  </p>
                </div>
                <div className="axis" data-mock-axis="role-fit" data-verdict={feedback.roleFitVerdict}>
                  <span className="axis-name">{t.miRoleFit}</span>
                  <span className="axis-score">{feedback.roleFit}</span>
                  <span className="axis-bar" aria-hidden="true">
                    <span className="axis-fill" style={{ width: `${feedback.roleFit}%` }} />
                  </span>
                  <p className="axis-word">
                    {feedback.roleFitVerdict === "good" ? t.miRoleFitGood : t.miRoleFitFix}
                  </p>
                </div>
                <button type="button" className="ss-secondary mock-next" data-mock-next="" onClick={nextQuestion}>
                  {t.miNextQuestion}
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {phase === "complete" ? (
        <div className="tool-output" data-tool-output="">
          <h3 className="result-title">{t.miRoundComplete}</h3>
          <p className="result-lead">{t.miRoundCompleteLead}</p>
          <button type="button" className="ss-primary mock-restart" data-mock-restart="" onClick={newRound}>
            {t.miRestart}
          </button>
          {upgrade && scored.current >= 3 ? (
            <div className="paywall-card" data-shipsite-paywall="">
              <p className="paywall-title">{upgrade.title}</p>
              <a
                className="ss-primary paywall-button"
                href={upgrade.href}
                data-shipsite-checkout=""
                data-product={upgrade.product}
                data-shipsite-cta=""
                data-shipsite-moment="result"
                data-shipsite-offer={upgrade.offer ?? upgrade.product}
              >
                {upgrade.button}
              </a>
              <p className="paywall-terms">{upgrade.terms}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
