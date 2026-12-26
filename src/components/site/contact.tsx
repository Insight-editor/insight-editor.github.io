import { ArrowRight, ArrowUpRight } from "lucide-react";
import { BRAND, CATEGORIES } from "@/lib/site";
import type { SiteDetails } from "@/lib/types";
import { Reveal } from "./reveal";
import { TransitionLink } from "./transition";

/** Closes the home page and every category page. The full contact page is app/(site)/contact. */
export function Contact({ site }: { site: SiteDetails }) {
  return (
    <section id="contact" className="border-t border-line bg-raise py-28 md:py-44">
      <div className="shell">
        <Reveal>
          <h2 className="display text-[clamp(2.75rem,9.4vw,10rem)] uppercase">
            <span className="mask-line"><span>Have a project </span></span>
            <span className="mask-line"><span style={{ "--i": 1 } as React.CSSProperties}>in mind?</span></span>
          </h2>
        </Reveal>
        <Reveal delay={0.12} className="mt-10 flex flex-col items-start gap-8 md:mt-14 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-md text-lg text-muted">Let’s turn your Minecraft vision into something worth watching.</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <TransitionLink href="/contact/" className="btn btn-line !min-h-16 !px-8 !text-base">Write a project brief <ArrowRight size={19} className="go" /></TransitionLink>
            <a href={site.fiverr_url} target="_blank" rel="noopener" className="btn btn-solid !min-h-16 !px-8 !text-base">Contact me on Fiverr <ArrowUpRight size={20} className="out" /></a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer({ site }: { site: SiteDetails }) {
  const social = ([["Fiverr", site.fiverr_url], ["YouTube", site.youtube_url], ["Discord", site.discord_url], ["X", site.x_url], ["Instagram", site.instagram_url]] as const).filter(([, url]) => url);
  return (
    <footer className="relative border-t border-line bg-raise">
      <div className="shell flex flex-col gap-8 py-10 text-[0.9375rem] lg:flex-row lg:items-center lg:justify-between">
        <span className="font-pixel text-2xl leading-none">{BRAND}</span>
        <ul className="flex flex-wrap gap-x-7 gap-y-1 text-muted">
          {CATEGORIES.map((c) => <li key={c.slug}><TransitionLink href={`/${c.slug}/`} className="link inline-block py-1.5 hover:text-white">{c.short}</TransitionLink></li>)}
        </ul>
        <ul className="flex flex-wrap gap-x-7 gap-y-1">
          {social.map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noopener" className="link inline-block py-1.5">{name}</a></li>)}
        </ul>
      </div>
    </footer>
  );
}
