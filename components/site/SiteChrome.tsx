"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import { usePathname } from "next/navigation";
import { normalizeRoutePath, siteConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * The site's shared chrome. The header keeps the brand left, the nav grouped
 * and the footer carries every page the site publishes. Both render from
 * lib/site-config.json — the same source the Studio edits — so a new page
 * reaches visitors without touching this file. The header takes its config
 * as a prop (callers pass siteConfig) and reads the active route from
 * usePathname, with currentPath as the prerender-time override.
 */

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const route = normalizeRoutePath(currentPath ?? pathname ?? "/");
  const t = uiStringsFor(config.language);
  const links = config.nav.map((item) => {
    const active = normalizeRoutePath(item.href) === route;
    return (
      <a key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
        {item.label}
      </a>
    );
  });
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipToContent}
      </a>
      <Header
        brand={<Brand name={config.brandName} logo={config.brandLogo} href="/" />}
        links={links}
        menuLabel={t.menuOpen}
      />
    </>
  );
}

export function SiteFooter() {
  const config = siteConfig;
  const groups = config.footerGroups?.map((group) => (
    <nav key={group.title} aria-label={group.title} className="ss-footer-group">
      <h2 className="ss-footer-heading">{group.title}</h2>
      <ul>
        {group.links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  ));
  return (
    <Footer smallprint={<p>{config.footerNote}</p>}>{groups}</Footer>
  );
}
