"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EASE } from "@/components/motion";
import { BRAND, cleanPath, NAV } from "@/lib/site";
import { TransitionLink, useNav } from "./transition";

const slide = { duration: 0.5, ease: EASE };

export function Nav({ fiverr }: { fiverr: string }) {
  const { path } = useNav();
  const here = cleanPath(usePathname());
  const [scrolled, setScrolled] = useState(false);
  const [section, setSection] = useState("home");
  const [hover, setHover] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // On the home page the marker follows the section being read.
  useEffect(() => {
    setMenu(false);
    if (here !== "/") return;
    setSection("home");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setSection(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [here]);

  useEffect(() => {
    if (menu) menuRef.current?.showModal();
  }, [menu]);

  const active = path === "/" ? (here === "/" ? section : "home") : path.slice(1);
  const current = (href: string) => (here === cleanPath(href) ? "page" : undefined);

  return (
    <header className={`fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color] duration-500 ${scrolled ? "border-line bg-ink/92 backdrop-blur-md" : "border-transparent"}`}>
      <nav aria-label="Main" className={`shell flex items-center justify-between gap-4 transition-[height] duration-500 ease-out ${scrolled ? "h-16" : "h-20 xl:h-24"}`}>
        <TransitionLink href="/" className="font-pixel text-xl leading-none sm:text-[1.625rem]">{BRAND}</TransitionLink>

        <ul className="hidden items-center xl:flex" onPointerLeave={() => setHover(null)}>
          {NAV.map(({ href, label, id }) => (
            <li key={id}>
              <TransitionLink href={href} aria-current={current(href)} onPointerEnter={() => setHover(id)}
                className={`relative flex h-10 items-center px-3 text-[0.9375rem] transition-colors duration-300 ${active === id ? "text-white" : "text-[#b4b4b4] hover:text-white"}`}>
                {hover === id && <m.span layoutId="nav-hover" transition={{ duration: 0.35, ease: EASE }} className="absolute inset-0 rounded-sm bg-white/8" />}
                <span className="relative">{label}</span>
                {active === id && <m.span layoutId="nav-mark" data-mark transition={slide} className="absolute inset-x-3 bottom-0.5 h-0.5 bg-red" />}
              </TransitionLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a href={fiverr} target="_blank" rel="noopener" className="btn btn-solid !min-h-10 !px-4 !text-sm">Hire Me <ArrowUpRight size={15} className="out" /></a>
          <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" className="-mr-3 grid size-11 place-items-center xl:hidden"><Menu size={22} /></button>
        </div>
      </nav>

      <dialog ref={menuRef} className="viewer xl:hidden" aria-label="Menu" onCancel={(e) => { e.preventDefault(); setMenu(false); }} onClose={() => setMenu(false)}>
        <AnimatePresence onExitComplete={() => menuRef.current?.close()}>
          {menu && (
            <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="flex h-full flex-col overflow-y-auto bg-ink">
              <div className="shell flex h-20 shrink-0 items-center justify-between">
                <span className="font-pixel text-xl leading-none">{BRAND}</span>
                <button type="button" onClick={() => setMenu(false)} aria-label="Close menu" className="-mr-3 grid size-11 place-items-center"><X size={24} /></button>
              </div>
              <m.ul initial="out" animate="in" variants={{ in: { transition: { staggerChildren: 0.04, delayChildren: 0.06 } } }} className="shell flex-1 pt-2">
                {NAV.map(({ href, label, id }) => (
                  <m.li key={id} variants={{ out: { opacity: 0, y: 18 }, in: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }} className="border-b border-line">
                    <TransitionLink href={href} aria-current={current(href)} onClick={() => setMenu(false)} className="flex items-center justify-between py-3 text-[1.625rem] font-medium tracking-[-0.03em] text-[#c8c8c8] aria-[current]:text-white">
                      {label}{current(href) && <span aria-hidden className="size-2 bg-red" />}
                    </TransitionLink>
                  </m.li>
                ))}
              </m.ul>
              <div className="shell py-8"><a href={fiverr} target="_blank" rel="noopener" className="btn btn-solid w-full">Hire Me on Fiverr <ArrowUpRight size={17} className="out" /></a></div>
            </m.div>
          )}
        </AnimatePresence>
      </dialog>
    </header>
  );
}
