import type { ReactNode } from "react";
import { Cards, Closing, Faq, HeroTool, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { JdQuestionsInstrument } from "@/components/native/tools/ToolInstruments";

/**
 * /interview-questions-generator/ — the dedicated page for the jd-questions
 * tool: the same instrument the home leads with, owning this page's first
 * screen at full size. The sections below answer what a visitor asks before
 * pasting a posting, and the page closes back at the tool.
 */

type Item = { title?: string; text?: string; href?: string };
type Step = { title?: string; text?: string };
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
};

export default function InterviewQuestionsGeneratorPage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language);
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const faq: Array<{ question: string; answer: string }> = Array.isArray(content?.faq) ? content.faq : [];
  const ctas: Array<{ label: string; href: string; primary?: boolean }> = Array.isArray(content?.ctas)
    ? content.ctas
    : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);
  const actionsSection = sections.find((section) => section.id === "start");
  const faqSection = sections.find((section) => section.id === "faq");
  const bodySections = sections.filter((section) => section.id !== "start" && section.id !== "faq");

  const nodes: ReactNode[] = bodySections.map((section, index) => {
    const key = section.id ?? `section-${index}`;
    if (Array.isArray(section.steps) && section.steps.length) {
      return (
        <Section key={key} id={section.id} title={section.title}>
          <Points
            ordered
            items={section.steps.map((step) => ({
              title: step.title,
              text: inline(step.text ?? ""),
            }))}
          />
        </Section>
      );
    }
    if (section.id === "limitations" && Array.isArray(section.items) && section.items.length) {
      // The honest-limits section reads as a list, not another row of cards:
      // candour reads as candour, not as marketing tiles.
      return (
        <Section key={key} id={section.id} title={section.title}>
          <ul className="limits-list">
            {section.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                {item.title ? <strong>{item.title}</strong> : null}
                {item.title ? " — " : ""}
                {inline(item.text ?? "")}
              </li>
            ))}
          </ul>
        </Section>
      );
    }
    if (Array.isArray(section.items) && section.items.length) {
      return (
        <Section key={key} id={section.id} title={section.title}>
          <Cards>
            {section.items.map((item, itemIndex) => (
              <div key={itemIndex} className="tool-card">
                <h3>{item.title}</h3>
                <p>{inline(item.text ?? "")}</p>
              </div>
            ))}
          </Cards>
        </Section>
      );
    }
    return (
      <Section key={key} id={section.id} title={section.title}>
        {section.body ? <p>{inline(section.body)}</p> : null}
      </Section>
    );
  });

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/interview-questions-generator/" />
      <main id="main">
        <HeroTool id="tool" title={content.h1} intro={content.heroText}>
          <JdQuestionsInstrument t={t} />
        </HeroTool>
        <article className="page-doc">
        {nodes}
        {faq.length ? (
          <Section id="faq" title={faqSection?.title ?? content.faqTitle ?? t.faqSectionTitle}>
            {faqSection?.body ? <p>{inline(faqSection.body)}</p> : null}
            <Faq
              items={faq.map((entry) => ({
                question: entry.question,
                answer: inline(entry.answer),
              }))}
            />
          </Section>
        ) : null}
        {actionsSection ? (
          <Closing
            id="start"
            title={actionsSection.title}
            line={actionsSection.body}
            action={
              primaryCta ? (
                <span className="closing-actions">
                  <a className="ss-primary" href={primaryCta.href}>
                    {primaryCta.label}
                  </a>
                  {secondaryCta ? (
                    <a className="ss-secondary" href={secondaryCta.href}>
                      {secondaryCta.label}
                    </a>
                  ) : null}
                </span>
              ) : null
            }
          />
        ) : null}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
