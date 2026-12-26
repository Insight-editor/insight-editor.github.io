import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { About } from "@/components/site/about";
import { Contact } from "@/components/site/contact";
import { Empty } from "@/components/site/empty";
import { Gallery } from "@/components/site/galleries";
import { HeroCanvas } from "@/components/site/hero-canvas";
import { Reveal } from "@/components/site/reveal";
import { TransitionLink } from "@/components/site/transition";
import { getPicture, getPublishedProjects, getSiteDetails } from "@/lib/data";
import { asset, CATEGORIES, SITE_URL, unbroken } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: `${SITE_URL}/` } };

const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

export default async function Home() {
  const [projects, site] = await Promise.all([getPublishedProjects(), getSiteDetails()]);
  const [still, avatar] = await Promise.all([getPicture("/stills/about.jpg"), getPicture(site.avatar)]);
  // Featured work leads each section; the rest keeps its order.
  const featured = [...projects].sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false));
  return (
    <>
      <section id="home" className="relative flex min-h-[max(100svh,620px)] flex-col justify-end">
        <HeroCanvas video={site.hero_video ? asset(site.hero_video) : null} />
        <div className="shell relative pb-10 pt-32 md:pb-14">
          <h1 className="display text-[clamp(2.6rem,8.1vw,9rem)] uppercase">
            <span className="line"><span style={d(0.15)}>Crafting cinematic</span></span>{" "}
            <span className="line"><span style={d(0.27)}>Minecraft</span></span>{" "}
            <span className="line"><span style={d(0.39)}>experiences.</span></span>
          </h1>
          <div className="mt-8 flex flex-col gap-8 md:mt-10 lg:flex-row lg:items-end lg:justify-between">
            <p className="rise max-w-[56ch] text-[1.0625rem] leading-relaxed text-[#c9c9c9]" style={d(0.6)}>
              From cinematic storytelling and immersive SMP trailers to high-quality Minecraft videos and thumbnails, I turn ideas into visuals worth watching.
            </p>
            <div className="rise flex flex-col gap-3 sm:flex-row" style={d(0.72)}>
              <a href="#cinematics" className="btn btn-solid">Explore My Work <ArrowRight size={17} className="go" /></a>
              <a href={site.fiverr_url} target="_blank" rel="noopener" className="btn btn-line">Hire Me on Fiverr <ArrowUpRight size={17} className="out" /></a>
            </div>
          </div>
        </div>
      </section>

      {CATEGORIES.map((c) => {
        const mine = featured.filter((p) => p.category === c.slug);
        return (
          <section key={c.slug} id={c.slug} className={`py-24 md:py-36 ${c.layout === "trailer" ? "bg-raise" : ""}`}>
            <div className="shell">
              <Reveal className="mb-10 grid gap-6 md:mb-16 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-16">
                <h2 className="section-title">{unbroken(c.name)}</h2>
                <div>
                  <p className="lede max-w-[54ch]">{c.intro}</p>
                  <TransitionLink href={`/${c.slug}/`} className="group mt-5 inline-flex min-h-11 items-center gap-2 text-[0.9375rem]">
                    <span className="link">See all {c.short.toLowerCase()}</span> <ArrowRight size={16} className="transition-transform duration-500 ease-out group-hover:translate-x-1" />
                  </TransitionLink>
                </div>
              </Reveal>
              {c.layout === "trailer" && <Reveal as="line" className="mb-10 h-px bg-gradient-to-r from-red to-transparent" />}
              {mine.length ? <Gallery layout={c.layout} projects={mine.slice(0, c.homeLimit)} /> : <Empty category={c} fiverr={site.fiverr_url} />}
            </div>
          </section>
        );
      })}

      <About site={site} still={still} avatar={avatar} />
      <Contact site={site} />
    </>
  );
}
