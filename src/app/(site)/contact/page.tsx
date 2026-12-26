import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { InquiryForm } from "@/components/site/inquiry-form";
import { getSiteDetails } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: "Tell me about your Minecraft project, or hire me on Fiverr.", alternates: { canonical: `${SITE_URL}/contact/` } };

const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

export default async function ContactPage() {
  const site = await getSiteDetails();
  const channels = [
    ["Fiverr", "See my profile and order", site.fiverr_url, true],
    ...(site.email ? [["Email", site.email, `mailto:${site.email}`, false]] : []),
  ] as [string, string, string, boolean][];
  return (
    <section id="contact" className="shell grid gap-14 pb-28 pt-36 md:pb-40 md:pt-48 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
      <div>
        <h1 className="display text-[clamp(2.75rem,6.4vw,7rem)]">
          <span className="line"><span>Tell me about</span></span>{" "}
          <span className="line"><span style={d(0.1)}>your project.</span></span>
        </h1>
        <p className="lede rise mt-8 max-w-[46ch]" style={d(0.3)}>Your world, your style. Share what you’re making and what it should feel like, and let’s turn it into something worth watching.</p>
        <ul className="rise mt-12 border-t border-line-strong lg:max-w-lg" style={d(0.42)}>
          {channels.map(([name, detail, href, external]) => (
            <li key={name} className="border-b border-line-strong">
              <a href={href} {...(external ? { target: "_blank", rel: "noopener" } : {})} className="group flex items-center justify-between gap-6 py-6">
                <span className="min-w-0 transition-transform duration-500 ease-out group-hover:translate-x-2">
                  <span className="block text-2xl font-medium tracking-[-0.03em]">{name}</span>
                  <span className="mt-1 block truncate text-muted">{detail}</span>
                </span>
                <span aria-hidden className="mark"><ArrowUpRight size={18} /></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="rise panel self-start p-5 sm:p-8" style={d(0.5)}>
        <InquiryForm fiverr={site.fiverr_url} email={site.email} formKey={site.web3forms_key} />
      </div>
    </section>
  );
}
