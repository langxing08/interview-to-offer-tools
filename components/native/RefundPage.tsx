import { LegalDoc } from "@/components/site/LegalDoc";

/** /refund/ — the refund policy, rendered as the site's reading document. */

export default function RefundPage({ content }: { content: any; config: any }) {
  return <LegalDoc route="/refund/" content={content} />;
}
