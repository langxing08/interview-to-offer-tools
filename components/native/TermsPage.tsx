import { LegalDoc } from "@/components/site/LegalDoc";

/** /terms/ — the terms of service, rendered as the site's reading document. */

export default function TermsPage({ content }: { content: any; config: any }) {
  return <LegalDoc route="/terms/" content={content} />;
}
