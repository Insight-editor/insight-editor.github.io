import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Contact } from "@/components/site/contact";
import { Empty } from "@/components/site/empty";
import { Gallery } from "@/components/site/galleries";
import { TransitionLink } from "@/components/site/transition";
import { getPublishedProjects, getSiteDetails } from "@/lib/data";
import { CATEGORIES, categoryBySlug, SITE_URL, unbroken } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map((c) => ({ category: c.slug }));

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = categoryBySlug((await params).category);
  return c ? { title: c.name, description: c.intro, alternates: { canonical: `${SITE_URL}/${c.slug}/` } } : {};
}

export default async function CategoryPage({ params }: Props) {
  const c = categoryBySlug((await params).category);
  if (!c) notFound();
  const [all, site] = await Promise.all([getPublishedProjects(), getSiteDetails()]);
  const projects = all.filter((p) => p.category === c.slug);
  const others = CATEGORIES.filter((o) => o.slug !== c.slug);
  return (
    <>
      <div className="shell pb-24 pt-36 md:pb-36 md:pt-52">
        <h1 className="display max-w-[12ch] text-[clamp(2.75rem,8vw,8.5rem)]"><span className="line"><span>{unbroken(c.name)}</span></span></h1>
        <p className="lede rise mb-14 mt-8 max-w-[56ch] md:mb-20" style={{ "--d": "0.35s" } as CSSProperties}>{c.intro}</p>
        {projects.length ? <Gallery layout={c.layout} projects={projects} atTop /> : <Empty category={c} fiverr={site.fiverr_url} />}
        <nav aria-label="Other work" className="mt-24 border-t border-line md:mt-36">
          {others.map((o) => (
            <TransitionLink key={o.slug} href={`/${o.slug}/`} className="group block border-b border-line py-5 text-[clamp(1.375rem,2.6vw,2.25rem)] font-medium tracking-[-0.03em] text-muted transition-colors duration-300 hover:text-white">
              <span className="block transition-transform duration-500 ease-out group-hover:translate-x-3">{o.short}</span>
            </TransitionLink>
          ))}
        </nav>
      </div>
      <Contact site={site} />
    </>
  );
}
