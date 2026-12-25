// mock-interview — the practice-round engine behind /ai-mock-interview/.
// Role + round type in; a six-question set out; each answer scored on three
// named axes (Structure / Specificity / Role fit) with written feedback.
// Pure, deterministic, in-browser — the free round never leaves the device.

export type RoundType = "behavioral" | "technical" | "final";

export interface MockRound {
  questions: string[];
}

const ROLE_STOPWORDS = new Set(["senior", "junior", "lead", "staff", "principal", "a", "an", "the", "of", "for", "and", "in", "on", "at"]);

function roleWords(role: string): string[] {
  return role
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !ROLE_STOPWORDS.has(w));
}

const OPENERS = [
  "To start simply: tell me about yourself, and how your path led to {role} work.",
  "What does a strong first 90 days look like for you in a {role} role?",
  "Why this role, at this point in your career?",
];

const BEHAVIORAL = [
  "Tell me about a project you owned that was going badly — what did you change?",
  "Describe a real disagreement with a teammate: what it was about, and how it ended.",
  "Tell me about a time you got difficult feedback. What did you do with it?",
  "Walk me through a decision you made with incomplete information — how did you decide?",
  "Tell me about a deadline you nearly missed. What did you cut, what did you protect?",
  "Describe the work you are proudest of, and why it mattered beyond you.",
];

const TECHNICAL = [
  "Walk me through the hardest technical problem you have solved this year — the symptom, the investigation, the fix.",
  "How do you decide something is done — what does your definition of done actually check?",
  "Tell me about a time you found a problem nobody else saw. How did you prove it was real?",
  "Which tool or method did you learn most recently, and how did you learn it fast enough to use it?",
  "Describe a trade-off you made between doing it right and doing it now.",
  "What would your last teammate say you are slowest at — and are they right?",
];

const FINAL = [
  "Where do you want to be two years from now, honestly?",
  "What kind of manager brings out your best work — and what drains it?",
  "Tell me about a professional failure you would handle differently today.",
  "What is a question you have about us that you have not been able to answer yet?",
  "If we made you the offer today, what would you need to settle before saying yes?",
  "What would make you decline an offer like ours?",
];

export function buildMockRound(round: RoundType): MockRound {
  return { questions: [...OPENERS, ...(round === "behavioral" ? BEHAVIORAL : round === "technical" ? TECHNICAL : FINAL)].slice(0, 6) };
}

export interface AnswerFeedback {
  structure: number;
  specificity: number;
  roleFit: number;
  structureVerdict: "good" | "fix";
  specificityVerdict: "good" | "fix";
  roleFitVerdict: "good" | "fix";
}

const NUMBER_CUE = /(\d+%|\$\d|\b\d[\d,.]*\b|\dh|\d+ (hours|days|weeks|months|quarters|years|people|engineers|users|customers))/i;
const OUTCOME_CUE = /\b(result|as a result|which|so that|ending|ended|shipped|cut|reduced|saved|grew|increased|landed|closed|won)\b/i;
const STRUCTURE_CUES = [/\b(context|situation|at the time|back then|we had|the team)\b/i, /\b(i|we)\s+\w+ed\b/i, /\b(in the end|as a result|which meant|the outcome|finally)\b/i];

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** The three-axis read of one spoken answer. Deliberately a structure check,
 * not a score of the person: it reads the text the visitor gave. */
export function scoreAnswer(answer: string, question: string, role: string): AnswerFeedback {
  const text = answer.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Structure: setup → actions → outcome, visible in the order of the text.
  let structure = 35;
  if (words.length >= 40) structure += 15;
  if (words.length >= 90) structure += 10;
  if (sentences.length >= 3) structure += 10;
  if (STRUCTURE_CUES[0].test(text)) structure += 10; // opens with context
  if (STRUCTURE_CUES[1].test(text)) structure += 10; // actions in past tense
  if (STRUCTURE_CUES[2].test(text) || OUTCOME_CUE.test(text.slice(Math.floor(text.length * 0.6)))) structure += 15; // closes with outcome
  const structureVerdict: "good" | "fix" = structure >= 70 ? "good" : "fix";

  // Specificity: numbers, timeframes, named things.
  let specificity = 30;
  if (NUMBER_CUE.test(text)) specificity += 30;
  const properNouns = (text.match(/\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\b/g) ?? []).length;
  if (properNouns >= 2) specificity += 15;
  if (words.length >= 80) specificity += 15;
  if (/\b(because|which meant|so that)\b/i.test(text)) specificity += 10;
  const specificityVerdict: "good" | "fix" = specificity >= 65 ? "good" : "fix";

  // Role fit: does the answer use the language of the role being tested?
  const keys = [...roleWords(role), ...roleWords(question)];
  const lower = ` ${text.toLowerCase()} `;
  const hits = keys.filter((k) => lower.includes(k)).length;
  let roleFit = 40 + Math.min(50, hits * 12);
  if (keys.length === 0) roleFit = 55;
  const roleFitVerdict: "good" | "fix" = roleFit >= 64 ? "good" : "fix";

  return {
    structure: clamp(structure),
    specificity: clamp(specificity),
    roleFit: clamp(roleFit),
    structureVerdict,
    specificityVerdict,
    roleFitVerdict,
  };
}
