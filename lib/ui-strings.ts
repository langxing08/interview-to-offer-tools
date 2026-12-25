// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (siteConfig.language) and passes `uiStringsFor(language)` to its "use
// client" tool as a prop; the tool renders `t.someKey`. This module imports
// nothing, so a client component that imports it ships only these strings,
// never lib/site-config.json.

/** Every string the site's own code writes, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  footerTopLink: "Back to top",

  // Shared tool words
  exampleChip: "Example",
  clearAction: "Clear",
  trySample: "Load the example",
  editSample: "This example is yours to edit — clear it to paste your own.",
  privacyLine: "Runs in your browser. Nothing you type leaves your device.",
  homePracticeTitle: "Two more tools, right here",
  faqSectionTitle: "Common questions",
  planPeriodMonthly: "Monthly",
  planPeriodYearly: "Yearly",
  planPeriodLabel: "Billing period",
  contactEmailLabel: "Your email",
  contactEmailPlaceholder: "you@example.com",
  contactEmailHint: "We reply to this address.",
  contactMessageLabel: "Your message",
  contactMessagePlaceholder: "What happened, and what you expected instead.",
  contactMessageHint: "Up to 10,000 characters.",
  contactSend: "Send the message",
  contactSending: "Sending…",
  contactSent: "Message stored — we read every one and reply by email.",
  contactError: "That did not go through and nothing was stored yet. Check the fields and try again.",

  // jd-questions tool
  jdInputLabel: "Job description",
  jdInputPlaceholder: "Paste the job posting here — responsibilities, requirements, the whole text.",
  jdInputLabelCount: "How many questions",
  jdCount8: "8 questions",
  jdCount12: "12 questions",
  jdActionReady: "Generate the question set",
  jdActionNotReady: "Paste a job description first",
  jdNotReadyHint: "The set is built from your posting, so it needs the text first.",
  jdWorking: "Reading the posting and building your set…",
  jdResultTitle: "Your question set",
  jdResultLead: "Questions {role} interviewers are most likely to ask:",
  jdRoleFallback: "this role's",
  jdErrorEmpty: "Paste a job description",
  jdErrorEmptyFix: "Copy the posting's text — responsibilities and requirements are enough — and try again.",
  jdSampleBadge: "Sample posting loaded — replace it with yours.",

  // star-generator tool
  starInputLabel: "Your story",
  starInputPlaceholder: "Describe the situation, what you were responsible for, what you did, and how it ended.",
  starActionReady: "Build the STAR answer",
  starActionNotReady: "Describe your story first",
  starNotReadyHint: "Two or three sentences are enough — the numbers matter most.",
  starWorking: "Structuring your story…",
  starResultTitle: "Your STAR answer",
  starSpokenTitle: "Spoken version",
  starSpokenLead: "Say it in about this many words:",
  starErrorEmpty: "Describe your story",
  starErrorEmptyFix: "Write what happened in plain sentences — the structure does the rest.",
  starSampleBadge: "Sample story loaded — replace it with yours.",
  starSituation: "Situation",
  starTask: "Task",
  starAction: "Action",
  starResult: "Result",

  // linkedin-generator tool
  liRoleLabel: "Target role",
  liRolePlaceholder: "The job you want next — e.g. Data Analyst",
  liExpLabel: "Experience",
  liExpPlaceholder: "Years in the field, e.g. 4",
  liSkillsLabel: "Key skills",
  liSkillsPlaceholder: "Comma-separated — e.g. SQL, dashboards, stakeholder reporting",
  liActionReady: "Write my headline and summary",
  liActionNotReady: "Add your target role first",
  liNotReadyHint: "The headline and summary are written from the role you name.",
  liWorking: "Writing your headline and summary…",
  liHeadlinesTitle: "Headline options",
  liSummaryTitle: "Summary",
  liErrorEmptyRole: "Add your target role",
  liErrorEmptyRoleFix: "Name the job you are targeting — the wording follows from it.",
  liSampleBadge: "Sample role loaded — replace it with yours.",
  liCopyNote: "Pick the headline that fits, paste it into LinkedIn, then adjust the About section in the same voice.",

  // negotiation-script tool
  negCurrentLabel: "Current offer",
  negCurrentPlaceholder: "What they offered, e.g. $95,000",
  negTargetLabel: "Target salary",
  negTargetPlaceholder: "What you want, e.g. $110,000",
  negLeverageLabel: "Your leverage",
  negLeveragePlaceholder: "Your strongest card — a competing offer, a signed client, a scarce skill",
  negActionReady: "Build the negotiation script",
  negActionNotReady: "Enter both amounts first",
  negNotReadyHint: "The script is built around your two numbers.",
  negWorking: "Drafting your script…",
  negResultTitle: "Your negotiation script",
  negOpeningTitle: "The opening line",
  negCounterTitle: "The counter",
  negJustifyTitle: "If they push back",
  negFallbackTitle: "If the number is fixed",
  negGapLead: "The gap you are asking them to close: {gap} — about {percent} above the offer.",
  negErrorEmpty: "Enter both amounts",
  negErrorEmptyFix: "The offer and your target are both needed to build the script.",
  negErrorBadAmount: "Use plain numbers for the amounts",
  negErrorBadAmountFix: "Write them like $95,000 or 95000 — no ranges.",
  negSampleBadge: "Sample amounts loaded — replace them with yours.",

  // mock-interview tool
  liCopyAction: "Copy",
  liCopied: "Copied",
  liCopySummary: "Copy the summary",
  miRoleLabel: "Target role",
  miRolePlaceholder: "The role you are interviewing for — e.g. Senior Product Manager",
  miRoundLabel: "Round type",
  miRoundBehavioral: "Behavioral",
  miRoundTechnical: "Technical screen",
  miRoundFinal: "Final round",
  miStartReady: "Start practice round",
  miStartNotReady: "Add your target role to start",
  miStartNotReadyHint: "The round's questions are tailored to the role you name.",
  miWorking: "Preparing your round…",
  miTimerLabel: "Time on this question",
  miAnswerLabel: "Your answer",
  miAnswerPlaceholder: "Answer the way you would in the room — two minutes of talking is about 250 words.",
  miAnswerAction: "Get my feedback",
  miAnswerNotReady: "Answer the question first",
  miAnswerError: "Nothing written to check",
  miAnswerErrorFix: "Type your answer in the box above — two rough sentences are enough to start.",
  starNoMetric: "No number in this story yet — add the real outcome (a percent, a count, a date) and rebuild the answer.",
  miNextQuestion: "Next question",
  miRestart: "New round",
  miQuestionOf: "Question {current} of {total}",
  miFeedbackTitle: "Feedback on that answer",
  miStructure: "Structure",
  miSpecificity: "Specificity",
  miRoleFit: "Role fit",
  miFeedbackWorking: "Checking your answer…",
  miFeedbackLead: "What worked, and what to add next pass:",
  miStructureGood: "The answer has a clear shape: setup, what you did, how it ended.",
  miStructureFix: "Open with one line of context, then the actions, then the outcome — in that order.",
  miSpecificityGood: "Concrete detail: numbers, names and tools make it credible.",
  miSpecificityFix: "Add the one number a listener would remember — a percentage, a count, a timeframe.",
  miRoleFitGood: "The answer maps to what this role actually does day to day.",
  miRoleFitFix: "Tie the story back to the skill this round is testing, and say the tool or method by name.",
  miUpgradeTitle: "Want the deeper cloud read on these answers?",
  miUpgradeB1: "Answers scored in seconds by a stronger cloud model",
  miUpgradeB2: "120 cloud feedback rounds a month",
  miUpgradeB3: "PDF export of the whole round",
  miRoundComplete: "Round complete — that was every question in the set.",
  miRoundCompleteLead: "Rerun the weakest ones: the second pass is where the improvement happens.",
  miErrorEmptyRole: "Add your target role",
  miErrorEmptyRoleFix: "Name the role — the question set is built from it.",
  miProgressInWords: "Speaking your questions and checking answers, all on this device…",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word. A key left out shows the
 * primary text. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.miQuestionOf, { current: 2, total: 5 }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
