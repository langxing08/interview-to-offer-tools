// star-generator — turns a story the visitor tells in plain sentences into
// a structured Situation-Task-Action-Result answer plus a short spoken
// version. Pure and deterministic: sentence parsing, ownership-verb and
// metric detection. The visitor's own wording and numbers are quoted back.

export interface StarAnswer {
  situation: string;
  task: string;
  action: string;
  result: string;
  spoken: string;
  metric: string;
}

const RESULT_CUES = /\b(result|results|cut|reduced|dropped|increased|grew|saved|improved|shipped|launched|delivered|won|achieved|ended|within \d|\d+%|\$\d|\d hours?|\d days?|\d weeks?|\d months?|\d×|\dx)\b/i;
const NUMBER_CUE = /(\d+%|\$\d[\d,]*(?:\.\d+)?|\b\d[\d,.]*\b|\bhalf\b|\bdouble\b|\btriple\b)/i;
const OWNERSHIP_CUES = /\b(owned|led|drove|was responsible|responsible for|managed|ran|built|designed|launched|initiated|took over|spearheaded|coordinated)\b/i;
const ACTION_START = /\b(i|we)\s+(built|designed|wrote|led|ran|created|set up|migrated|automated|negotiated|talked|met|analyzed|tested|fixed|refactored|paired|trained|onboarded|reviewed|proposed|shipped|rolled out|introduced|started|launched|cut|reduced|changed|moved|added|removed|rebuilt|organized|scheduled|presented|convinced|aligned|documented|debugged|investigated|measured)\b/i;

function sentencesOf(story: string): string[] {
  return story
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The sentence with the outcome: prefers a concrete number, then result
 * verbs. Later matching sentences win ties (outcomes close the story). The
 * visitor's words go back verbatim. */
function findResultSentence(sentences: string[]): { sentence: string; metric: string } {
  let best = -1;
  let bestScore = 0;
  let metric = "";
  for (let i = 0; i < sentences.length; i += 1) {
    const s = sentences[i];
    const m = s.match(NUMBER_CUE);
    const score = (m ? 2 : 0) + (RESULT_CUES.test(s) ? 1 : 0);
    if (score >= bestScore && score > 0) {
      bestScore = score;
      best = i;
      if (m) metric = m[1];
    }
  }
  if (best < 0) {
    const fallback = sentences[sentences.length - 1] ?? "";
    return { sentence: fallback, metric: "" };
  }
  return { sentence: sentences[best], metric };
}

function trimLead(sentence: string): string {
  return sentence.replace(/^(and|then|so|but|also|finally)[,\s]+/i, "").trim();
}

function stripLeadPronoun(sentence: string): string {
  return sentence.replace(/^(i|we)\s+/i, "");
}

export function buildStarAnswer(story: string): StarAnswer {
  const sentences = sentencesOf(story);
  const { sentence: resultSentence, metric } = findResultSentence(sentences);
  const resultIdx = sentences.indexOf(resultSentence);

  const situationParts = sentences.filter((_, i) => i !== resultIdx).slice(0, 1);
  const situation = situationParts.length > 0 ? situationParts[0] : sentences[0] ?? "";

  const ownership = sentences.find((s) => OWNERSHIP_CUES.test(s) && s !== resultSentence);
  const task = ownership
    ? `You were responsible for: ${stripLeadPronoun(trimLead(ownership)).replace(/[.!?]$/, "")}.`
    : `You were responsible for turning ${situation ? "that situation" : "it"} around.`;

  const actionSentences = sentences.filter(
    (s) => s !== resultSentence && s !== situation && s !== ownership && ACTION_START.test(s),
  );
  const actions = (actionSentences.length > 0 ? actionSentences : sentences.filter((s) => s !== resultSentence && s !== situation))
    .slice(0, 3)
    .map((s) => trimLead(s));

  const spokenParts = [situation, ...actions.slice(0, 2), resultSentence].filter(Boolean);
  const spoken = spokenParts.join(" ");

  return {
    situation: situation || story.trim(),
    task,
    action: actions.join(" "),
    result: resultSentence,
    spoken,
    metric,
  };
}
