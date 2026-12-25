// jd-questions — the question-set engine behind / and
// /interview-questions-generator/. Pure, deterministic, in-browser: the
// posting text is parsed into a role title and topic keywords, and the set
// is composed from a keyword-mapped bank so every question traces back to
// the visitor's own text. No network, no model.

export interface JdQuestionGroup {
  name: string;
  questions: string[];
}

export interface JdQuestionSet {
  role: string;
  groups: JdQuestionGroup[];
  total: number;
}

/** Keyword → question. Each question embeds the visitor's own keyword so
 * the set visibly comes from their posting. */
const KEYWORD_BANK: Array<{ keys: string[]; group: "Technical" | "Role-specific" | "Behavioral"; question: string }> = [
  { keys: ["kubernetes", "k8s"], group: "Technical", question: "Walk me through a production incident in a Kubernetes cluster that you debugged — what did you check first, and what was the fix?" },
  { keys: ["aws", "azure", "gcp", "cloud"], group: "Technical", question: "How do you balance cost and reliability when a service runs in the cloud? Give a real example." },
  { keys: ["docker", "container"], group: "Technical", question: "Tell me about a container build or image you shrank or hardened — what changed and why?" },
  { keys: ["ci/cd", "ci cd", "pipeline", "jenkins", "github actions", "gitlab"], group: "Technical", question: "Describe a pipeline you built or rescued. What did it automate, and what broke along the way?" },
  { keys: ["terraform", "infrastructure as code", "ansible"], group: "Technical", question: "What has gone wrong for you in infrastructure-as-code, and how did you catch it before production?" },
  { keys: ["python"], group: "Technical", question: "What is the most non-trivial thing you have built in Python, and what made it hard?" },
  { keys: ["typescript", "javascript", "node"], group: "Technical", question: "Tell me about a frontend or Node bug that took you longest to find — how did you finally isolate it?" },
  { keys: ["react", "vue", "angular"], group: "Technical", question: "Describe a rendering or performance problem you diagnosed in a component tree." },
  { keys: ["java", "spring", "kotlin"], group: "Technical", question: "Walk me through a JVM service you tuned — what was the symptom and what fixed it?" },
  { keys: ["go", "golang", "rust"], group: "Technical", question: "What did you build in Go or Rust that a scripting language could not have carried?" },
  { keys: ["sql", "postgres", "mysql", "database"], group: "Technical", question: "Tell me about a query or schema you had to redesign under load. What was slow, and what did you change?" },
  { keys: ["api", "rest", "graphql", "grpc"], group: "Technical", question: "Describe an API you designed from scratch — how did you decide its shape, and what would you change now?" },
  { keys: ["microservice"], group: "Technical", question: "Where have microservices helped you, and where did they hurt? Be specific." },
  { keys: ["security", "vulnerability", "owasp"], group: "Technical", question: "Tell me about a security issue you found or fixed — how was it found, and what shipped after?" },
  { keys: ["machine learning", " ml ", "data science", "llm", "ai "], group: "Technical", question: "Describe a model or data product you shipped — how did you know it was actually working?" },
  { keys: ["test", "testing", "qa ", "tdd"], group: "Technical", question: "What is your testing approach when there is no time to test everything? What do you cover first?" },
  { keys: ["on-call", "on call", "incident", "sre", "reliability"], group: "Technical", question: "Walk me through your worst on-call incident — the timeline, the mistake, and the guardrail you added after." },
  { keys: ["performance", "latency", "scale", "scalab", "throughput"], group: "Technical", question: "Tell me about a system you scaled — what was the bottleneck and how did you prove it?" },
  { keys: ["migrat"], group: "Technical", question: "Describe a migration you ran — the plan, what went wrong, and what you would do differently." },
  { keys: ["stakeholder"], group: "Behavioral", question: "The posting mentions stakeholder management. Tell me about delivering unwelcome news to a stakeholder — how did you frame it?" },
  { keys: ["leadership", "lead ", "managed", "managing"], group: "Behavioral", question: "Tell me about leading a piece of work without formal authority — how did you get people moving?" },
  { keys: ["mentor", "coach"], group: "Behavioral", question: "Who was the last person you mentored, and what changed for them?" },
  { keys: ["agile", "scrum", "kanban", "sprint"], group: "Role-specific", question: "How do you keep a sprint on track when priorities change mid-week?" },
  { keys: ["cross-functional", "cross functional"], group: "Behavioral", question: "Tell me about working with a team whose incentives were different from yours — how did the work ship?" },
  { keys: ["communication", "communicate"], group: "Behavioral", question: "Describe a time you had to explain a technical decision to a non-technical audience." },
  { keys: ["product", "roadmap", "user "], group: "Role-specific", question: "How do you decide what to build when the roadmap is ambiguous? Give an example." },
  { keys: ["analytic", "dashboard", "reporting", "metrics"], group: "Role-specific", question: "Which number did your last dashboard change someone's mind about?" },
  { keys: ["remote", "distributed", "async"], group: "Behavioral", question: "How do you keep a distributed team aligned without meetings? What has actually worked?" },
  { keys: ["startup", "fast-paced", "ambigu"], group: "Behavioral", question: "Tell me about doing your best work with half the information you wanted." },
];

const BEHAVIORAL_STAPLES = [
  "Tell me about a project you owned that was going badly. What did you change?",
  "Describe a real disagreement with a teammate — what it was about and how it ended.",
  "Walk me through the work you are proudest of, and why it mattered to the business.",
  "Tell me about a deadline you nearly missed. What did you cut, and what did you protect?",
];

const ROLE_SPECIFIC_STAPLES = [
  "What would a strong first 90 days in this role look like to you?",
  "Which line in this job description would you need the most ramp-up on?",
  "Why this role, and why now?",
];

function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/\s+/g, " ")} `;
}

/** The role title, read out of the posting: the noun phrase after
 * "hiring/looking for/role of a …", or the best-known title match. */
export function detectRole(jd: string): string {
  const patterns = [
    /(?:hiring|looking for|seeking|recruiting|role of|position of)\s+(?:an?\s+)?([A-Z][A-Za-z0-9/&+.\- ]{2,48}?)(?=[.,;:\n]|\s+(?:to|who|with|in|on|for|and|that)\b)/,
    /(?:role|position)\s*(?::|—|-)\s*([A-Z][A-Za-z0-9/&+.\- ]{2,48}?)(?=[.,;:\n]|\s+(?:to|who|with|in|on|for|and|that)\b)/,
    /(?:join us as|as our)\s+(?:an?\s+)?([A-Z][A-Za-z0-9/&+.\- ]{2,48}?)(?=[.,;:\n]|\s+(?:to|who|with|in|on|for|and|that)\b)/,
  ];
  for (const re of patterns) {
    const m = jd.match(re);
    if (m) return m[1].trim().replace(/\s+(Engineer|Analyst|Manager|Designer|Scientist|Developer|Specialist|Lead|Director)\b.*$/i, "$1").trim();
  }
  const titleMatch = jd.match(/\b(Senior|Staff|Lead|Junior|Principal)?\s?(Platform|Software|Frontend|Backend|Full[- ]?Stack|Data|Product|Marketing|Sales|DevOps|Site Reliability|Machine Learning|QA|Support|Security|UX|UI|Graphic|Content|Operations|Finance|HR|Project|Program)\s+(Engineer|Analyst|Manager|Designer|Scientist|Developer|Specialist|Lead|Administrator|Coordinator)\b/);
  if (titleMatch) return titleMatch[0].replace(/\s+/g, " ").trim();
  return "";
}

interface Pick {
  question: string;
  seen: Set<string>;
}

function takeUnique(pick: Pick, question: string): boolean {
  const key = question.toLowerCase().replace(/[^a-z0-9 ]/g, "").slice(0, 60);
  if (pick.seen.has(key)) return false;
  pick.seen.add(key);
  return true;
}

/** Build the set: technical questions from the posting's own keywords,
 * behavioral staples every interviewer keeps ready, role-specific ones that
 * quote the posting back. Order the way an interview day actually runs. */
export function generateQuestionSet(jdText: string, count: number): JdQuestionSet {
  const text = normalize(jdText);
  const technical: string[] = [];
  const behavioral: string[] = [];
  const roleSpecific: string[] = [];
  const seen = new Set<string>();
  const pick: Pick = { question: "", seen };

  for (const entry of KEYWORD_BANK) {
    if (!entry.keys.some((k) => text.includes(k))) continue;
    if (!takeUnique(pick, entry.question)) continue;
    if (entry.group === "Technical") technical.push(entry.question);
    else if (entry.group === "Behavioral") behavioral.push(entry.question);
    else roleSpecific.push(entry.question);
  }

  for (const q of BEHAVIORAL_STAPLES) {
    if (behavioral.length >= 5) break;
    if (takeUnique(pick, q)) behavioral.push(q);
  }
  for (const q of ROLE_SPECIFIC_STAPLES) {
    if (roleSpecific.length >= 3) break;
    if (takeUnique(pick, q)) roleSpecific.push(q);
  }

  // Round-robin the buckets so every group is present, technical first
  // (screens start there), then behavioral, then role-specific.
  const ordered: string[] = [];
  const buckets = [technical, behavioral, roleSpecific];
  let added = true;
  let idx = 0;
  while (ordered.length < count && added) {
    added = false;
    for (let b = 0; b < buckets.length; b += 1) {
      const q = buckets[b][idx];
      if (q && ordered.length < count) {
        ordered.push(q);
        added = true;
      }
    }
    idx += 1;
  }

  const grouped: JdQuestionGroup[] = [
    { name: "Technical", questions: [] },
    { name: "Behavioral", questions: [] },
    { name: "Role-specific", questions: [] },
  ];
  for (const q of ordered) {
    if (technical.includes(q)) grouped[0].questions.push(q);
    else if (behavioral.includes(q)) grouped[1].questions.push(q);
    else grouped[2].questions.push(q);
  }

  return {
    role: detectRole(jdText),
    groups: grouped.filter((g) => g.questions.length > 0),
    total: ordered.length,
  };
}
