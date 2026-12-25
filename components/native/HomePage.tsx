import type { ReactNode } from "react";
import { Cards, Closing, Faq, HeroTool, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import {
  JdQuestionsInstrument,
  LinkedinGeneratorInstrument,
  StarGeneratorInstrument,
} from "@/components/native/tools/ToolInstruments";

/**
 * / — the home. The approved composition: the jd-questions instrument owns the
 * first screen (HeroTool: one compact H1 line, the tool, the lede under it),
 * then the five sibling tools as cards, how it works, the two more instruments
 * this page runs itself, the questions, and the closing action back up.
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

export default function HomePage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language);
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const faq: Array<{ question: string; answer: string }> = Array.isArray(content?.faq) ? content.faq : [];
  const ctas: Cta[] = Array.isArray(content?.ctas) ? content.ctas : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);

  const bodySections = sections.filter((section) => section.id !== "actions");
  const actionsSection = sections.find((section) => section.id === "actions");

  // The sections render in the content array's order; the two extra
  // instruments this page runs sit just before the questions.
  const nodes: ReactNode[] = [];
  let practicePlaced = false;
  bodySections.forEach((section, index) => {
    const key = section.id ?? `section-${index}`;
    if (!practicePlaced && section.id === "faq") {
      nodes.push(
        <Section key="practice-here" id="practice-here" title={t.homePracticeTitle}>
          <div className="tool-duo">
            <StarGeneratorInstrument t={t} compact />
            <LinkedinGeneratorInstrument t={t} compact />
          </div>
        </Section>,
      );
      practicePlaced = true;
    }
    if (section.id === "faq") {
      nodes.push(
        <Section key={key} id="faq" title={section.title}>
          <Faq
            items={faq.map((entry) => ({
              question: entry.question,
              answer: inline(entry.answer),
            }))}
          />
        </Section>,
      );
      return;
    }
    if (Array.isArray(section.steps) && section.steps.length) {
      nodes.push(
        <Section key={key} id={section.id} title={section.title}>
          <Points
            ordered
            items={section.steps.map((step, stepIndex) => ({
              title: step.title,
              text: inline(step.text),
              key: `step-${stepIndex}`,
            }))}
          />
        </Section>,
      );
      return;
    }
    if (Array.isArray(section.items) && section.items.length) {
      nodes.push(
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
        </Section>,
      );
      return;
    }
    nodes.push(
      <Section key={key} id={section.id} title={section.title}>
        {section.body ? <p>{inline(section.body)}</p> : null}
      </Section>,
    );
  });
  if (!practicePlaced) {
    nodes.push(
      <Section key="practice-here" id="practice-here" title={t.homePracticeTitle}>
        <div className="tool-duo">
          <StarGeneratorInstrument t={t} compact />
          <LinkedinGeneratorInstrument t={t} compact />
        </div>
      </Section>,
    );
  }

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" />
      <main id="main">
        <HeroTool id="tool" title={content.h1} intro={content.heroText}>
          <JdQuestionsInstrument t={t} />
        </HeroTool>
        <article className="page-doc">
        {nodes}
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
