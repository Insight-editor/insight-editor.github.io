import type { ReactNode } from "react";
import { Motion } from "@/components/motion";
import { Backdrop } from "@/components/site/backdrop";
import { Footer } from "@/components/site/contact";
import { Nav } from "@/components/site/nav";
import { PageStage, TransitionProvider } from "@/components/site/transition";
import { ViewerProvider } from "@/components/site/viewer";
import { getPicture, getSiteDetails } from "@/lib/data";
import { CATEGORIES } from "@/lib/site";
import type { Picture } from "@/lib/types";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const site = await getSiteDetails();
  const views: Record<string, Picture> = {};
  for (const [path, still] of [...CATEGORIES.map((c) => [`/${c.slug}`, c.still]), ["/about", "/stills/cinematics.jpg"], ["/contact", "/stills/contact.jpg"]]) {
    const picture = await getPicture(still);
    if (picture) views[path] = picture;
  }
  return (
    <Motion>
      <TransitionProvider>
        <a href="#main" className="fixed left-4 top-4 z-50 -translate-y-24 bg-white px-4 py-2 text-ink focus:translate-y-0">Skip to content</a>
        <Nav fiverr={site.fiverr_url} />
        <Backdrop views={views} />
        <ViewerProvider><PageStage>{children}</PageStage></ViewerProvider>
        <Footer site={site} />
      </TransitionProvider>
    </Motion>
  );
}
