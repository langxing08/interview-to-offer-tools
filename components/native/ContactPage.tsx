import { Cards, Points, Section, inline } from "@/components/Layout";
import { ContactForm } from "@/components/site/ContactForm";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * /contact/ — the message desk. The form sits where the eye lands, on the
 * same rehearsal green the tools practice on; what to include follows it,
 * and the page closes by handing the visitor back to the form.
 */

type Item = { title?: string; text?: string };
type SectionShape = { id?: string; title?: string; body?: string; items?: Item[] };

export default function ContactPage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language);
  const sections: SectionShape[] = Array.isArray(content?.sections) ? content.sections : [];
  const ctas: Array<{ label: string; href: string; primary?: boolean }> = Array.isArray(content?.ctas)
    ? content.ctas
    : [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const secondaryCta = ctas.find((cta) => cta !== primaryCta);
  const message = sections.find((section) => section.id === "message");
  const rest = sections.filter((section) => section.id !== "message");

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/contact/" />
      <main id="main">
        <div className="doc-head ss-container">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="doc-lede">{inline(content.heroText)}</p> : null}
        </div>

        {message ? (
          <Section id="message" title={message.title}>
            {message.body ? <p>{inline(message.body)}</p> : null}
            <div className="instrument rehearsal contact-panel">
              <ContactForm t={t} />
            </div>
            {Array.isArray(message.items) && message.items.length ? (
              <Cards>
                {message.items.map((item, index) => (
                  <div key={index} className="tool-card">
                    <h3>{item.title}</h3>
                    <p>{inline(item.text ?? "")}</p>
                  </div>
                ))}
              </Cards>
            ) : null}
          </Section>
        ) : null}

        {rest.map((section, index) => {
          const key = section.id ?? `section-${index}`;
          return (
            <Section key={key} id={section.id} title={section.title}>
              {section.body ? <p>{inline(section.body)}</p> : null}
              {Array.isArray(section.items) && section.items.length ? (
                <Points
                  items={section.items.map((item, itemIndex) => ({
                    title: item.title,
                    text: item.text,
                    key: `item-${itemIndex}`,
                  }))}
                />
              ) : null}
            </Section>
          );
        })}

        <div className="doc-actions ss-container">
          {primaryCta ? (
            <a className="ss-primary" href={primaryCta.href}>
              {primaryCta.label}
            </a>
          ) : null}
          {secondaryCta ? (
            <a className="ss-secondary" href={secondaryCta.href}>
              {secondaryCta.label}
            </a>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
