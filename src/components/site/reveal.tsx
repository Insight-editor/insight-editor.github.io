"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = {
  children?: ReactNode;
  delay?: number;
  className?: string;
  /** up: fades up. card: the picture is unmasked, then its caption follows. line: draws a rule. blocks: raises the skyline. */
  as?: "up" | "card" | "line" | "blocks";
};

/** Plays once, the first time it scrolls into view. */
export function Reveal({ children, delay = 0, className = "", as = "up" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.add("is-in");
        io.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`reveal-${as} ${className}`} style={{ "--d": `${delay}s` } as CSSProperties}>{children}</div>;
}

const HEIGHTS = [2, 2, 3, 4, 4, 6, 7, 6, 5, 5, 3, 3, 2, 1, 1, 2, 2, 3, 5, 6, 8, 9, 9, 7, 6, 4, 4, 3, 2, 2, 1, 1, 1, 2, 3, 3, 5, 5, 4, 3, 2, 2, 1, 2, 3, 4, 4, 3];

/** A low block horizon used to open a section. */
export function Skyline({ className = "" }: { className?: string }) {
  return (
    <Reveal as="blocks" className={`flex items-end ${className}`}>
      {HEIGHTS.map((h, i) => <span key={i} aria-hidden className="flex-1" style={{ height: `${(h / 9) * 100}%`, "--i": i } as CSSProperties} />)}
    </Reveal>
  );
}
