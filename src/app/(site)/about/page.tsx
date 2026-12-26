import type { Metadata } from "next";
import { About } from "@/components/site/about";
import { Contact } from "@/components/site/contact";
import { getPicture, getSiteDetails } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteDetails();
  return { title: "About", description: `${site.display_name}. ${site.headline}.`, alternates: { canonical: `${SITE_URL}/about/` } };
}

export default async function AboutPage() {
  const site = await getSiteDetails();
  const [still, avatar] = await Promise.all([getPicture("/stills/about.jpg"), getPicture(site.avatar)]);
  return (
    <>
      <About site={site} still={still} avatar={avatar} page />
      <Contact site={site} />
    </>
  );
}
