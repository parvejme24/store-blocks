import type { StoreTemplate } from "@/templates/types";
import { templateStyle } from "@/templates/tokens";
import { STORE_NAME } from "@/config/storefront";
import { ManagedLandingFrame } from "./landing/ManagedLanding";
import type { LandingContent } from "@/lib/landing-content.schema";
import { HOME_MODE } from "@/config/storefront";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { StoreProviders } from "./StoreProviders";

/**
 * Shell for every storefront page. Applies the template's colour tokens to the
 * whole subtree, including the shared header and footer.
 *
 * `basePath` is "" for the main store and "/themes/<id>" for a theme's own site,
 * so every shop link stays inside that site. Theme sites also get the demo cart,
 * product, checkout and sign-in pages.
 */
export function StoreFrame({
  template,
  basePath = "",
  children,
  landingContent
}: {
  template: StoreTemplate;
  basePath?: string;
  children: React.ReactNode;
  landingContent?: LandingContent;
}) {
  const isLanding = template.kind === "landing";
  const isThemeSite = basePath !== "";
  const links = {
    shopHref: `${basePath}/products`,
    homeHref: basePath || "/",
    adminHref: `${basePath}/admin`,
    cartHref: `${basePath}/cart`,
    loginHref: `${basePath}/login`,
    wishlistHref: `${basePath}/wishlist`,
    aboutHref: `${basePath}/about`,
    contactHref: `${basePath}/contact`,
    trackHref: `${basePath}/track`
  };
  // Theme demo sites show the theme name; the real store shows its configured name.
  const storeName = isThemeSite ? template.name : STORE_NAME;
  const categories = template.demo.categories.map((category) => category.title);

  if (isLanding && template.landingDefaults) return <ManagedLandingFrame id={template.id} basePath={basePath} initial={landingContent ?? template.landingDefaults} demo={isThemeSite || HOME_MODE === "landing"}>{children}</ManagedLandingFrame>;

  return (
    <div
      lang={template.demo.locale ?? "en"}
      style={templateStyle(template)}
      className="flex min-h-screen flex-col bg-background text-foreground"
    >
      <StoreProviders basePath={basePath} themeId={template.id} landing={isLanding} catalog={template.samples}>
        <SiteHeader
          {...links}
          dealsHref={`${basePath}/deals`}
          searchProducts={isThemeSite ? template.samples : undefined}
          storeName={storeName}
          logoUrl={template.logo}
          announcement={template.demo.announcement}
          categories={categories}
          categoryItems={template.demo.categories.map(({ title, subtitle, image }) => ({ title, subtitle, image }))}
        />
        <main className="flex-1">{children}</main>
        <SiteFooter {...links} storeName={storeName} logoUrl={template.logo} categories={categories} />
      </StoreProviders>
    </div>
  );
}
