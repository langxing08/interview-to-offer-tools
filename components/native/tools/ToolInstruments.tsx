"use client";

import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { track } from "@/lib/shipsite-events";
import { uiStringsFor } from "@/lib/ui-strings";
import { generateQuestionSet } from "@/lib/tools/jd-questions";
import { buildStarAnswer } from "@/lib/tools/star-generator";
import { buildLinkedinProfile } from "@/lib/tools/linkedin-generator";
import { buildNegotiationScript, formatAmount, parseAmount } from "@/lib/tools/negotiation-script";

type Strings = ReturnType<typeof uiStringsFor>;

/** Fill a copy template's {placeholders}. */
const fmt = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? ""));

/**
 * The first-screen instruments. Each is the tool-spec contract made visible:
 * the capability root carries data-capability + data-operation + data-state,
 * every control carries its spec input id in data-tool-input, the primary
 * button sits in .capability-actions with .primary, and the result lands in
 * exactly one data-tool-output element, only once it exists.
 */

function SampleNote({ text }: { text: string }) {
  return <p className="sample-note">{text}</p>;
}

function ResultShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="instrument-result" aria-live="polite">
      <div className="tool-output" data-tool-output="">
        <h3 className="result-title">{title}</h3>
        {lead ? <p className="result-lead">{lead}</p> : null}
        {children}
      </div>
    </div>
  );
}

function ErrorNote({ message, fix }: { message: string; fix: string }) {
  return (
    <div className="instrument-error" role="alert">
      <strong>{message}</strong>
      <span>{fix}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* jd-questions — the home page's lead instrument                    */
/* ---------------------------------------------------------------- */

// The example the field opens with (the acceptance sample): a real posting's
// text, marked data-shipsite-sample, editable in place.
const SAMPLE_JD =
  "We are hiring a Platform Engineer to run our Kubernetes clusters and partner with stakeholder management across teams.";

export function JdQuestionsInstrument({ t }: { t: Strings }) {
  const [jd, setJd] = useState(SAMPLE_JD);
  const [count, setCount] = useState(8);
  const [set, setSet] = useState<ReturnType<typeof generateQuestionSet> | null>(null);
  const [error, setError] = useState<{ message: string; fix: string } | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const ready = jd.trim().length > 0;

  function run(event: FormEvent) {
    event.preventDefault();
    const text = jd.trim();
    if (!text) {
      setError({ message: t.jdErrorEmpty, fix: t.jdErrorEmptyFix });
      track("task_error", { capability: "jd-questions", reason: "empty_input" });
      ref.current?.focus();
      return;
    }
    setError(null);
    track("task_start", { capability: "jd-questions" });
    setSet(generateQuestionSet(text, count));
    track("task_complete", { capability: "jd-questions" });
  }

  return (
    <div
      className="instrument rehearsal"
      data-capability="jd-questions"
      data-operation="tool-spec"
      data-state={error ? "error" : set ? "success" : "idle"}
    >
      <form noValidate onSubmit={run}>
        <label className="instrument-label" htmlFor="jd-text">
          {t.jdInputLabel}
        </label>
        <textarea
          id="jd-text"
          ref={ref}
          className="instrument-textarea ss-field"
          data-tool-input="job-description"
          data-shipsite-sample=""
          rows={8}
          placeholder={t.jdInputPlaceholder}
          value={jd}
          onChange={(event) => setJd(event.target.value)}
        />
        <SampleNote text={t.jdSampleBadge} />
        <div className="instrument-row">
          <label className="instrument-mini" htmlFor="jd-count">
            {t.jdInputLabelCount}
          </label>
          <select
            id="jd-count"
            className="ss-field instrument-select"
            data-tool-input="question-count"
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
          >
            <option value={8}>8</option>
            <option value={12}>12</option>
          </select>
        </div>
        <div className="capability-actions">
          <button
            type="submit"
            className="ss-primary primary"
            data-jtbd-action="generate"
            aria-describedby={ready ? undefined : "jd-notready-hint"}
          >
            {ready ? t.jdActionReady : t.jdActionNotReady}
          </button>
          {!ready ? (
            <p className="instrument-hint" id="jd-notready-hint">
              {t.jdNotReadyHint}
            </p>
          ) : null}
        </div>
        {error ? <ErrorNote message={error.message} fix={error.fix} /> : null}
        <p className="privacy-line">{t.privacyLine}</p>
      </form>
      {set ? (
        <ResultShell title={t.jdResultTitle} lead={fmt(t.jdResultLead, { role: set.role || t.jdRoleFallback })}>
          {set.groups.map((group) => (
            <div key={group.name} className="qgroup">
              <h4>{group.name}</h4>
              <ol className="qlist">
                {group.questions.map((question, index) => (
                  <li key={index}>{question}</li>
                ))}
              </ol>
            </div>
          ))}
        </ResultShell>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* star-generator — also operable on the home page                   */
/* ---------------------------------------------------------------- */

const SAMPLE_STORY =
  "Our checkout migration kept failing. I owned the rollback plan, led three engineers, and we cut failed checkouts from 4% to 0.5% in six weeks.";

export function StarGeneratorInstrument({ t, compact }: { t: Strings; compact?: boolean }) {
  const [story, setStory] = useState(SAMPLE_STORY);
  const [answer, setAnswer] = useState<ReturnType<typeof buildStarAnswer> | null>(null);
  const [error, setError] = useState<{ message: string; fix: string } | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const ready = story.trim().length > 0;

  function run(event: FormEvent) {
    event.preventDefault();
    const text = story.trim();
    if (!text) {
      setError({ message: t.starErrorEmpty, fix: t.starErrorEmptyFix });
      track("task_error", { capability: "star-generator", reason: "empty_input" });
      ref.current?.focus();
      return;
    }
    setError(null);
    track("task_start", { capability: "star-generator" });
    setAnswer(buildStarAnswer(text));
    track("task_complete", { capability: "star-generator" });
  }

  const spoken = answer && "spoken" in answer && typeof answer.spoken === "string" ? answer.spoken : null;

  return (
    <div
      className={compact ? "instrument panel compact" : "instrument panel"}
      data-capability="star-generator"
      data-operation="tool-spec"
      data-state={error ? "error" : answer ? "success" : "idle"}
    >
      <form noValidate onSubmit={run}>
        <label className="instrument-label" htmlFor="star-story">
          {t.starInputLabel}
        </label>
        <textarea
          id="star-story"
          ref={ref}
          className="instrument-textarea ss-field"
          data-tool-input="story"
          data-shipsite-sample=""
          rows={compact ? 5 : 7}
          placeholder={t.starInputPlaceholder}
          value={story}
          onChange={(event) => setStory(event.target.value)}
        />
        <SampleNote text={t.starSampleBadge} />
        <div className="capability-actions">
          <button
            type="submit"
            className="ss-primary primary"
            data-jtbd-action="generate"
            aria-describedby={ready ? undefined : "star-notready-hint"}
          >
            {ready ? t.starActionReady : t.starActionNotReady}
          </button>
          {!ready ? (
            <p className="instrument-hint" id="star-notready-hint">
              {t.starNotReadyHint}
            </p>
          ) : null}
        </div>
        {error ? <ErrorNote message={error.message} fix={error.fix} /> : null}
        <p className="privacy-line">{t.privacyLine}</p>
      </form>
      {answer ? (
        <ResultShell title={t.starResultTitle}>
          <div className="star-grid">
            <div className="star-part">
              <h4>{t.starSituation}</h4>
              <p>{answer.situation}</p>
            </div>
            <div className="star-part">
              <h4>{t.starTask}</h4>
              <p>{answer.task}</p>
            </div>
            <div className="star-part">
              <h4>{t.starAction}</h4>
              <p>{answer.action}</p>
            </div>
            <div className="star-part">
              <h4>{t.starResult}</h4>
              <p>{answer.result}</p>
              {!answer.metric ? <p className="result-note">{t.starNoMetric}</p> : null}
            </div>
          </div>
          {spoken ? (
            <div className="star-spoken">
              <h4>{t.starSpokenTitle}</h4>
              <p>{fmt(t.starSpokenLead, { words: spoken.split(/\s+/).length })}</p>
              <blockquote>{spoken}</blockquote>
            </div>
          ) : null}
        </ResultShell>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* linkedin-generator — also operable on the home page               */
/* ---------------------------------------------------------------- */

const SAMPLE_LINKEDIN = { role: "Data Analyst", experience: "4", skills: "SQL, dashboards" };

export function LinkedinGeneratorInstrument({ t, compact }: { t: Strings; compact?: boolean }) {
  const [role, setRole] = useState(SAMPLE_LINKEDIN.role);
  const [experience, setExperience] = useState(SAMPLE_LINKEDIN.experience);
  const [skills, setSkills] = useState(SAMPLE_LINKEDIN.skills);
  const [profile, setProfile] = useState<ReturnType<typeof buildLinkedinProfile> | null>(null);
  const [error, setError] = useState<{ message: string; fix: string } | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = role.trim().length > 0;

  async function copyText(text: string, mark: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setCopied(mark);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(null), 2000);
  }

  function run(event: FormEvent) {
    event.preventDefault();
    const name = role.trim();
    if (!name) {
      setError({ message: t.liErrorEmptyRole, fix: t.liErrorEmptyRoleFix });
      track("task_error", { capability: "linkedin-generator", reason: "empty_role" });
      ref.current?.focus();
      return;
    }
    setError(null);
    track("task_start", { capability: "linkedin-generator" });
    setProfile(buildLinkedinProfile(name, experience, skills));
    track("task_complete", { capability: "linkedin-generator" });
  }

  return (
    <div
      className={compact ? "instrument panel compact" : "instrument panel"}
      data-capability="linkedin-generator"
      data-operation="tool-spec"
      data-state={error ? "error" : profile ? "success" : "idle"}
    >
      <form noValidate onSubmit={run}>
        <div className="instrument-fields">
          <label className="instrument-label" htmlFor="li-role">
            {t.liRoleLabel}
          </label>
          <input
            id="li-role"
            ref={ref}
            className="ss-field"
            data-tool-input="target-role"
            data-shipsite-sample=""
            type="text"
            placeholder={t.liRolePlaceholder}
            value={role}
            onChange={(event) => setRole(event.target.value)}
          />
          <label className="instrument-label" htmlFor="li-exp">
            {t.liExpLabel}
          </label>
          <input
            id="li-exp"
            className="ss-field"
            data-tool-input="experience"
            type="text"
            inputMode="numeric"
            placeholder={t.liExpPlaceholder}
            value={experience}
            onChange={(event) => setExperience(event.target.value)}
          />
          <label className="instrument-label" htmlFor="li-skills">
            {t.liSkillsLabel}
          </label>
          <input
            id="li-skills"
            className="ss-field"
            data-tool-input="skills"
            type="text"
            placeholder={t.liSkillsPlaceholder}
            value={skills}
            onChange={(event) => setSkills(event.target.value)}
          />
        </div>
        <SampleNote text={t.liSampleBadge} />
        <div className="capability-actions">
          <button
            type="submit"
            className="ss-primary primary"
            data-jtbd-action="generate"
            aria-describedby={ready ? undefined : "li-notready-hint"}
          >
            {ready ? t.liActionReady : t.liActionNotReady}
          </button>
          {!ready ? (
            <p className="instrument-hint" id="li-notready-hint">
              {t.liNotReadyHint}
            </p>
          ) : null}
        </div>
        {error ? <ErrorNote message={error.message} fix={error.fix} /> : null}
        <p className="privacy-line">{t.privacyLine}</p>
      </form>
      {profile ? (
        <ResultShell title={t.liHeadlinesTitle}>
          <ol className="qlist headline-list">
            {profile.headlines.map((headline, index) => (
              <li key={index} className="headline-option">
                <span className="headline-text">{headline}</span>
                <button type="button" className="copy-btn" onClick={() => copyText(headline, `h${index}`)}>
                  {copied === `h${index}` ? t.liCopied : t.liCopyAction}
                </button>
              </li>
            ))}
          </ol>
          <div className="summary-block">
            <h4>{t.liSummaryTitle}</h4>
            {profile.summary.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
            <button
              type="button"
              className="copy-btn copy-summary"
              onClick={() => copyText(profile.summary.join("\n\n"), "summary")}
            >
              {copied === "summary" ? t.liCopied : t.liCopySummary}
            </button>
          </div>
          <p className="result-note">{t.liCopyNote}</p>
        </ResultShell>
      ) : null}
    </div>
  );
}
