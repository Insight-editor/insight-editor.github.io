"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import type { CSSProperties } from "react";
import type { Picture } from "@/lib/types";
import { useNav } from "./transition";

// Fixed positions, so the server and the browser draw the same specks.
const DUST = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 9) % 97}%`, top: `${(i * 53 + 14) % 78}%`, "--s": `${2 + (i % 3)}px`, "--t": `${15 + ((i * 7) % 12)}s`, "--w": `${-((i * 5) % 17)}s`,
}) as CSSProperties);

/** The world behind each page. It stays mounted between pages and dissolves from one view to the next. */
export function Backdrop({ views }: { views: Record<string, Picture> }) {
  const { path } = useNav();
  const view = views[path];
  return (
    <div aria-hidden className="backdrop">
      <AnimatePresence initial={false}>
        {view && (
          <m.div key={path} initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 0.8, ease: "easeInOut" }, scale: { duration: 2.4, ease: [0.16, 1, 0.3, 1] } }} className="absolute inset-0">
            <Image src={view.src} alt="" fill loading="eager" sizes="100vw" className="object-cover object-[68%_50%]" />
          </m.div>
        )}
      </AnimatePresence>
      {view && <div className="dust">{DUST.map((style, i) => <i key={i} style={style} />)}</div>}
    </div>
  );
}
