import type { ReactNode } from "react";

import { Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";

/**
 * The reading document the legal pages share: one clean column of paper,
 * the page's sections in the order the copy gives them, and the page's one
 * action at the end. Each legal route keeps its own page component file;
 * this is the presentation they agree on, the way the tools agree on the
 * rehearsal card.
 */

type Item = { title?: string; text?: string; body?: string };
type Step = { title?: string; text?: string };
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
};

export function LegalDoc({ route, content }: { route: string; content: any }) {
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const ctas: Array<{ label: string; href: string; primary?: boolean }> = Array.isArray(content?.ctas)
    ? content.ctas
    : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);

  return (
    <>
      <SiteHeader config={siteConfig} currentPath={route} />
      <main id="main">
        <div className="doc-head ss-container">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="doc-lede">{inline(content.heroText)}</p> : null}
        </div>
        {sections.map((section, index) => {
          const key = section.id ?? `section-${index}`;
          return (
            <Section key={key} id={section.id} title={section.title}>
              {section.body ? <p>{inline(section.body)}</p> : null}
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
              {Array.isArray(section.items) && section.items.length ? (
                <Points
                  items={section.items.map((item, itemIndex) => ({
                    title: item.title,
                    text: item.text ?? item.body,
                    key: `item-${itemIndex}`,
                  }))}
                />
              ) : null}
            </Section>
          );
        })}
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
