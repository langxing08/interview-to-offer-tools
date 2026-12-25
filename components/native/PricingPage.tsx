import { Faq, PlanCard, Plans, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * /pricing/ — the pricing contract as cards and one comparison table. The
 * paid launch has not started, so no tier carries a checkout control: the
 * page states each tier's real contract price and what it includes, and the
 * page's one action hands the visitor back to free practice.
 */

type Item = { title?: string; text?: string };
type Step = { title?: string; text?: string };
type PlanTable = {
  caption?: string;
  columns?: string[];
  rows?: Array<{ cells?: string[] }>;
  lastCheckedAt?: string;
};
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
  table?: PlanTable;
};

function planFromTitle(title: string): { name: string; price?: string; period?: string } {
  const dash = title.indexOf(" — ");
  if (dash === -1) return { name: title };
  const name = title.slice(0, dash);
  const rest = title.slice(dash + 3);
  const match = rest.match(/^(\$[\d,]+)\s+(.+)$/);
  return match ? { name, price: match[1], period: match[2] } : { name, period: rest };
}

const PLAN_BILLING: Record<string, "month" | "year" | undefined> = {
  Pro: "month",
  "Pro yearly": "year",
};

const PLAN_FEATURED: Record<string, boolean> = { Pro: true };

export default function PricingPage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language);
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const faq: Array<{ question: string; answer: string }> = Array.isArray(content?.faq) ? content.faq : [];
  const ctas: Array<{ label: string; href: string; primary?: boolean }> = Array.isArray(content?.ctas)
    ? content.ctas
    : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);
  const plansSection = sections.find((section) => section.id === "plans");
  const otherSections = sections.filter((section) => section.id !== "plans");

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/pricing/" />
      <main id="main">
        <div className="doc-head ss-container">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="doc-lede">{inline(content.heroText)}</p> : null}
        </div>

        {plansSection && Array.isArray(plansSection.items) ? (
          <Section id={plansSection.id} title={plansSection.title}>
            {plansSection.body ? <p>{inline(plansSection.body)}</p> : null}
            <Plans
              periods={{ month: t.planPeriodMonthly, year: t.planPeriodYearly, label: t.planPeriodLabel }}
            >
              {plansSection.items.map((item, index) => {
                const plan = planFromTitle(item.title ?? `Plan ${index + 1}`);
                return (
                  <PlanCard
                    key={plan.name}
                    name={plan.name}
                    price={plan.price ?? (item.text ?? "").match(/\$\d[\d,]*/)?.[0]}
                    period={plan.period}
                    billing={PLAN_BILLING[plan.name]}
                    featured={PLAN_FEATURED[plan.name]}
                  >
                    <p className="plan-body">{inline(item.text ?? "")}</p>
                  </PlanCard>
                );
              })}
            </Plans>
          </Section>
        ) : null}

        {otherSections.map((section, index) => {
          const key = section.id ?? `section-${index}`;
          const table = section.table;
          return (
            <Section key={key} id={section.id} title={section.title}>
              {section.body ? <p>{inline(section.body)}</p> : null}
              {table ? (
                <figure className="doc-table">
                  <div className="ss-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col" />
                          {(table.columns ?? []).map((column) => (
                            <th key={column} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(table.rows ?? []).map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            <th scope="row">{row.cells?.[0]}</th>
                            {(row.cells ?? []).slice(1).map((cell, cellIndex) => (
                              <td key={cellIndex}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {table.lastCheckedAt ? (
                    <figcaption className="doc-caption">
                      {table.caption} — checked{" "}
                      <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                    </figcaption>
                  ) : table.caption ? (
                    <figcaption className="doc-caption">{table.caption}</figcaption>
                  ) : null}
                </figure>
              ) : null}
              {Array.isArray(section.items) && section.items.length ? (
                <Points
                  items={section.items.map((item, itemIndex) => ({
                    title: item.title,
                    text: item.text,
                    key: `item-${itemIndex}`,
                  }))}
                />
              ) : null}
              {Array.isArray(section.steps) && section.steps.length ? (
                <Points
                  ordered
                  items={section.steps.map((step, stepIndex) => ({
                    title: step.title,
                    text: step.text,
                    key: `step-${stepIndex}`,
                  }))}
                />
              ) : null}
            </Section>
          );
        })}

        {faq.length ? (
          <Section id="faq" title={content.faqTitle ?? t.faqSectionTitle}>
            <Faq
              items={faq.map((entry) => ({
                question: entry.question,
                answer: inline(entry.answer),
              }))}
            />
          </Section>
        ) : null}

        {primaryCta ? (
          <div className="doc-actions ss-container">
            <a className="ss-primary" href={primaryCta.href}>
              {primaryCta.label}
            </a>
            {secondaryCta ? (
              <a className="ss-secondary" href={secondaryCta.href}>
                {secondaryCta.label}
              </a>
            ) : null}
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
