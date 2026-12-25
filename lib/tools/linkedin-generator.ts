// linkedin-generator — three headline options and an About-section summary
// written from the visitor's target role, years of experience and key
// skills. Pure, deterministic, in-browser; the visitor's own words carry
// through so the result reads as theirs.

export interface LinkedinProfile {
  headlines: string[];
  summary: string[];
  years: number | null;
}

function parseYears(experience: string): number | null {
  const m = experience.match(/(\d{1,2})/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 40 ? n : null;
}

function parseSkills(skills: string): string[] {
  return skills
    .split(/[,;/•|]|\band\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
    .slice(0, 6);
}

function titleCase(role: string): string {
  const minor = new Set(["a", "an", "the", "of", "for", "and", "in", "on", "to", "at"]);
  return role
    .split(/\s+/)
    .map((w, i) => (i > 0 && minor.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export function buildLinkedinProfile(roleRaw: string, experience: string, skillsRaw: string): LinkedinProfile {
  const role = titleCase(roleRaw.trim());
  const years = parseYears(experience);
  const skills = parseSkills(skillsRaw);
  const lead = skills.slice(0, 2).join(", ");
  const yearsPart = years !== null ? `${years}+ years` : "hands-on years";

  const headlines: string[] = [];
  if (skills.length >= 2) {
    headlines.push(`${role} | ${lead}`);
    headlines.push(`${role} — ${lead} that move the numbers`);
  } else if (skills.length === 1) {
    headlines.push(`${role} | ${skills[0]}`);
    headlines.push(`${role} — ${skills[0]}, applied end to end`);
  } else {
    headlines.push(`${role}`);
    headlines.push(`${role} — building the work, not just the title`);
  }
  headlines.push(`${role} | ${yearsPart} in ${skills[0] ?? "the field"} | Open to new roles`);

  const skillSentence =
    skills.length > 0
      ? `My work sits on ${skills.slice(0, 3).join(", ")}${skills.length > 3 ? ", and the rest of the toolkit as needed" : ""}.`
      : `My work is learning the tools a problem actually needs.`;
  const expSentence =
    years !== null
      ? `${role} with ${years}+ years of experience, mostly the parts of the job that don't fit a job description.`
      : `${role}, focused on the parts of the job that don't fit a job description.`;

  const summary: string[] = [
    `${expSentence} I care about work that ships and holds up after the launch post, and I'd rather show a result than describe a process.`,
    `${skillSentence} Right now I'm looking for my next ${role.toLowerCase()} role — if your team needs someone who takes ownership early, my messages are open.`,
  ];

  return { headlines: headlines.slice(0, 3), summary, years };
}
