import { LegalDoc } from "@/components/site/LegalDoc";

/** /privacy/ — the privacy policy, rendered as the site's reading document. */

export default function PrivacyPage({ content }: { content: any; config: any }) {
  return <LegalDoc route="/privacy/" content={content} />;
}
