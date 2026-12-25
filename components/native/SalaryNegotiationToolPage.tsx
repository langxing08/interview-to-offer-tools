import type { ReactNode } from "react";
import { Cards, Closing, Faq, HeroTool, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { NegotiationScriptInstrument } from "@/components/native/tools/NegotiationScriptInstrument";

/**
 * /salary-negotiation-tool/ — the draft's composition: the negotiation-script
 * instrument owns the first screen (one compact serif title, the green card),
 * then how it works, what it covers, the honest limits, the questions, and the
 * closing action back up to the tool.
 */

type Cta = { label: string; href: string; primary?: boolean };
type Item = { title?: string; text?: string; href?: string };
type Step = { title?: string; text?: string };
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
};

const SELF_PATH = "/salary-negotiation-tool/";

export default function SalaryNegotiationToolPage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language);
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const faq: Array<{ question: string; answer: string }> = Array.isArray(content?.faq) ? content.faq : [];
  const ctas: Cta[] = Array.isArray(content?.ctas) ? content.ctas : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);

  const faqSection = sections.find((section) => section.id === "faq");
  const bodySections = sections.filter((section) => section.id !== "rehearse" && section.id !== "faq");
  const actionsSection = sections.find((section) => section.id === "rehearse");

  // The page's own tool is the action's target: a CTA that names this page
  // scrolls back up to the card instead of reloading.
  const selfLink = (href: string) => (href === SELF_PATH ? "#tool" : href);

  function renderSection(section: SectionShape, index: number): ReactNode {
    const key = section.id ?? `section-${index}`;
    if (Array.isArray(section.steps) && section.steps.length) {
      return (
        <Section key={key} id={section.id} title={section.title}>
          <Points
            ordered
            items={section.steps.map((step, stepIndex) => ({
              title: step.title,
              text: inline(step.text),
              key: `step-${stepIndex}`,
            }))}
          />
        </Section>
      );
    }
    if (Array.isArray(section.items) && section.items.length) {
      return (
        <Section key={key} id={section.id} title={section.title}>
          <Cards>
            {section.items.map((item, itemIndex) => {
              const inner = (
                <>
                  <h3>{item.title}</h3>
                  <p>{inline(item.text)}</p>
                </>
              );
              return item.href ? (
                <a key={itemIndex} className="tool-card" href={item.href}>
                  {inner}
                </a>
              ) : (
                <div key={itemIndex} className="tool-card">
                  {inner}
                </div>
              );
            })}
          </Cards>
        </Section>
      );
    }
    return (
      <Section key={key} id={section.id} title={section.title}>
        {section.body ? <p>{inline(section.body)}</p> : null}
      </Section>
    );
  }

  return (
    <>
      <SiteHeader config={siteConfig} currentPath={SELF_PATH} />
      <main id="main">
        <HeroTool id="tool" title={content.h1} intro={content.heroText}>
          <NegotiationScriptInstrument t={t} />
        </HeroTool>
        <article className="page-doc">
        {bodySections.map(renderSection)}
        <Section key="faq" id="faq" title={faqSection?.title ?? t.faqSectionTitle}>
          {faqSection?.body ? <p>{inline(faqSection.body)}</p> : null}
          <Faq
            items={faq.map((entry) => ({
              question: entry.question,
              answer: inline(entry.answer),
            }))}
          />
        </Section>
        {actionsSection ? (
          <Closing
            id={actionsSection.id ?? "start"}
            title={actionsSection.title}
            line={actionsSection.body}
            action={
              primaryCta ? (
                <span className="closing-actions">
                  <a className="ss-primary" href={selfLink(primaryCta.href)}>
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
