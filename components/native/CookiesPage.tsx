import { LegalDoc } from "@/components/site/LegalDoc";

/** /cookies/ — the cookie policy, rendered as the site's reading document. */

export default function CookiesPage({ content }: { content: any; config: any }) {
  return <LegalDoc route="/cookies/" content={content} />;
}
