import type { ReactNode } from "react";

import { Cards, Closing, Faq, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";

/**
 * /behavioral-interview-questions/ — the pure-content guide: what behavioral
 * questions are, how the STAR method answers them, the scenario lists with
 * short STAR snippets, and the FAQ. No instrument on this page: it teaches
 * the task and hands the reader to the tools' own pages.
 */

type Item = { title?: string; body?: string; text?: string };
type Step = { title?: string; body?: string; text?: string };
type TableShape = {
  caption?: string;
  columns: string[];
  rows: { cells: string[] }[];
};
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
  table?: TableShape;
};

const ROUTE = "/behavioral-interview-questions/";

function paragraphs(text?: string): ReactNode[] {
  return (text ?? "")
    .split(/\n{2,}/)
    .filter((block) => block.trim())
    .map((block, index) => <p key={index}>{inline(block)}</p>);
}

function itemText(item: Item): string {
  return item.body ?? item.text ?? "";
}

export default function BehavioralInterviewQuestionsPage({ content }: { content: any; config: any }) {
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const faq: Array<{ question: string; answer: string }> = Array.isArray(content?.faq) ? content.faq : [];
  const ctas: Array<{ label: string; href: string; primary?: boolean }> = Array.isArray(content?.ctas)
    ? content.ctas
    : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);
  const closingSection = sections.find((section) => section.id === "start");
  const bodySections = sections.filter((section) => section.id !== "start");

  return (
    <>
      <SiteHeader config={siteConfig} currentPath={ROUTE} />
      <main id="main">
        <article className="page-doc">
          <div className="doc-head ss-container">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="doc-lede">{inline(content.heroText)}</p> : null}
          </div>
          {bodySections.map((section, index) => {
            const key = section.id ?? `section-${index}`;
            return (
              <Section key={key} id={section.id} title={section.title}>
                {paragraphs(section.body)}
                {Array.isArray(section.steps) && section.steps.length ? (
                  <Points
                    ordered
                    items={section.steps.map((step, stepIndex) => ({
                      title: step.title,
                      text: inline(step.body ?? step.text ?? ""),
                      key: `step-${stepIndex}`,
                    }))}
                  />
                ) : null}
                {section.table && Array.isArray(section.table.rows) && section.table.rows.length ? (
                  <table className="data-table">
                    {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                    <thead>
                      <tr>
                        {section.table.columns.map((column) => (
                          <th scope="col" key={column}>
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.cells.map((cell, cellIndex) =>
                            cellIndex === 0 ? (
                              <th scope="row" key={cellIndex}>
                                {cell}
                              </th>
                            ) : (
                              <td key={cellIndex}>{cell}</td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                {Array.isArray(section.items) && section.items.length ? (
                  <Cards>
                    {section.items.map((item, itemIndex) => (
                      <div key={itemIndex} className="tool-card">
                        <h3>{item.title}</h3>
                        <p>{inline(itemText(item))}</p>
                      </div>
                    ))}
                  </Cards>
                ) : null}
              </Section>
            );
          })}
          {faq.length ? (
            <Section id="faq" title="Behavioral interview FAQ">
              <Faq
                items={faq.map((entry, index) => ({
                  question: entry.question,
                  answer: inline(entry.answer),
                  key: `faq-${index}`,
                }))}
              />
            </Section>
          ) : null}
          {closingSection ? (
            <Closing
              id="start"
              title={closingSection.title}
              line={inline(closingSection.body ?? "")}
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
