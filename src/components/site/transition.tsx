"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cleanPath } from "@/lib/site";

type Nav = { go: (href: string) => void; /** Where the visitor is, or is on the way to. */ path: string; leaving: boolean };
const NavContext = createContext<Nav>({ go: () => {}, path: "/", leaving: false });
export const useNav = () => useContext(NavContext);

const LEAVE_MS = 240;

/** Lets the current page leave before the next one arrives. The next page loads during that time. */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const here = cleanPath(usePathname());
  const [target, setTarget] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setTarget(null), [here]);
  useEffect(() => {
    const cancel = () => { clearTimeout(timer.current); setTarget(null); };
    window.addEventListener("popstate", cancel);
    return () => { window.removeEventListener("popstate", cancel); clearTimeout(timer.current); };
  }, []);

  const go = useCallback((href: string) => {
    const next = cleanPath(href);
    clearTimeout(timer.current);
    if (next === here) {
      setTarget(null);
      window.scrollTo({ top: 0 });
      return;
    }
    router.prefetch(href);
    setTarget(next);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(() => router.push(href), calm ? 0 : LEAVE_MS);
  }, [here, router]);

  const leaving = target !== null && target !== here;
  const value = useMemo(() => ({ go, path: target ?? here, leaving }), [go, target, here, leaving]);
  return <NavContext value={value}>{children}</NavContext>;
}

/** A normal link (opens in new tabs, works without scripts) that plays the page transition. */
export function TransitionLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { go } = useNav();
  return <Link href={href} onNavigate={(e) => { e.preventDefault(); go(href); }} {...props} />;
}

export function PageStage({ children }: { children: ReactNode }) {
  const { leaving } = useNav();
  const here = usePathname();
  return (
    <>
      <span aria-hidden className={`load-bar ${leaving ? "is-loading" : ""}`} />
      <main id="main" className="stage" data-leaving={leaving || undefined}>
        <div key={here} className="page-in">{children}</div>
      </main>
    </>
  );
}
