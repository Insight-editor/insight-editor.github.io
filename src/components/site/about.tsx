import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { BRAND, CATEGORIES } from "@/lib/site";
import type { Picture, SiteDetails } from "@/lib/types";
import { Reveal, Skyline } from "./reveal";
import { TransitionLink } from "./transition";

const SERVICES: Record<string, string> = {
  cinematics: "Shots in any world or server, at any angle and resolution.",
  "long-form": "SMP episodes, build showcases and challenges.",
  thumbnails: "Full HD, in any style or a custom look.",
  trailers: "Short-form and long-form promos for servers and SMPs.",
  "short-form": "Vertical edits for Shorts, TikTok and Reels.",
};

type Props = { site: SiteDetails; still: Picture | null; avatar: Picture | null; /** On its own page rather than inside the home page. */ page?: boolean };

export function About({ site, still, avatar, page = false }: Props) {
  // The opening sentence carries the introduction; the rest follows at reading size.
  const [, lead = site.bio, rest = ""] = /^([\s\S]+?[.!?])\s+([\s\S]+)$/.exec(site.bio.trim()) ?? [];
  const Heading = page ? "h1" : "h2";
  const lines = ["The creator", "behind the", "cinematics."];
  return (
    <section id="about" className={`relative ${page ? "pb-24 pt-36 md:pb-36 md:pt-48" : "overflow-hidden pb-24 pt-52 md:pb-36 md:pt-72"}`}>
      {!page && <Skyline className="skyline absolute inset-x-0 top-0 h-28 rotate-180 md:h-40" />}
      <div className="shell relative">
        <Reveal>
          <Heading className="display text-[clamp(2.75rem,8vw,8.5rem)] uppercase">
            {lines.map((l, i) => <span key={l} className="mask-line"><span style={{ "--i": i } as React.CSSProperties}>{l}{i < 2 ? " " : ""}</span></span>)}
          </Heading>
        </Reveal>
        <div className="mt-14 grid gap-10 md:mt-24 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <Reveal as="card" className="lg:sticky lg:top-28 lg:self-start">
            <div className="media aspect-[4/5] max-h-[720px] w-full">
              {still && <Image src={still.src} alt="" fill sizes="(min-width: 1024px) 40vw, 94vw" className="object-cover object-[78%_50%]" />}
              {avatar ? (
                <Image src={avatar.src} alt={site.display_name} fill sizes="(min-width: 1024px) 40vw, 94vw" className="object-cover" />
              ) : (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/90 to-transparent" />
                  <p className="absolute inset-x-6 bottom-6 font-pixel text-[clamp(1.5rem,3vw,2.5rem)] leading-none">{BRAND}</p>
                </>
              )}
            </div>
          </Reveal>
          <div>
            <Reveal>
              <h3 className="text-lg font-medium">{site.display_name}</h3>
              <p className="mt-1 text-muted">{site.headline}</p>
            </Reveal>
            <Reveal delay={0.08} className="focus-in">
              <p className="mt-8 text-[clamp(1.5rem,2.7vw,2.5rem)] font-medium leading-[1.18] tracking-[-0.03em]">{lead}</p>
            </Reveal>
            {rest && <Reveal delay={0.16} className="focus-in"><p className="mt-8 max-w-[62ch] whitespace-pre-line text-[clamp(1.0625rem,1.25vw,1.1875rem)] leading-[1.65] text-[#c9c9c9]">{rest}</p></Reveal>}
            <div className="mt-16">
              <Reveal><h4 className="text-lg font-medium">What I make</h4></Reveal>
              <ul className="mt-4 border-t border-line">
                {CATEGORIES.map((c, i) => (
                  <li key={c.slug} className="border-b border-line">
                    <Reveal delay={i * 0.05}>
                      <TransitionLink href={`/${c.slug}/`} className="group grid min-h-14 items-center gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_1fr_1.5rem]">
                        <span className="font-medium transition-transform duration-500 ease-out group-hover:translate-x-2">{c.short}</span>
                        <span className="text-muted transition-colors duration-300 group-hover:text-[#d0d0d0]">{SERVICES[c.slug] ?? c.intro}</span>
                        <ArrowRight size={17} aria-hidden className="-translate-x-2 opacity-0 transition duration-500 ease-out group-hover:translate-x-0 group-hover:opacity-100 max-sm:hidden" />
                      </TransitionLink>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
            <Reveal className="mt-16">
              <h4 className="text-lg font-medium">How I work</h4>
              <p className="mt-3 max-w-[62ch] whitespace-pre-line leading-relaxed text-muted">{site.approach}</p>
              <p className="mt-8 text-muted">Based in Pakistan. Speaks English and Urdu.</p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
