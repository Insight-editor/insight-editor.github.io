"use client";

import { Maximize2, Play } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState, type ReactNode } from "react";
import { EASE } from "@/components/motion";
import { categoryBySlug } from "@/lib/site";
import type { Layout, Work } from "@/lib/types";
import { LeadContext, Poster } from "./poster";
import { Reveal } from "./reveal";
import { metaOf, useViewer } from "./viewer";

type Props = { projects: Work[] };

/** The clickable card shared by every gallery. */
function Card({ projects, index, className = "", children }: Props & { index: number; className?: string; children: ReactNode }) {
  const open = useViewer();
  const p = projects[index];
  return (
    <button type="button" data-project={p.id} aria-label={`Open ${p.title}`} className={`group card ${className}`} onClick={() => open(projects, index)}>
      {children}
    </button>
  );
}

/** Small label on the picture. Its red block stretches while the card is hovered. */
const Tag = ({ project }: { project: Work }) => (
  <span className="tag cap"><i aria-hidden />{project.type || categoryBySlug(project.category)?.short}</span>
);

const PlayMark = () => (
  <span aria-hidden className="cap absolute bottom-4 left-4"><span className="mark"><Play size={17} fill="currentColor" strokeWidth={0} /></span></span>
);

/** Widescreen frames: one full-width opener, then uneven pairs like a storyboard. */
function Cinematics({ projects }: Props) {
  const caption = (p: Work) => (
    <div className="cap mt-4 flex items-baseline justify-between gap-6">
      <div className="min-w-0">
        <h3 className="text-lg font-medium tracking-[-0.02em] md:text-xl"><span className="link">{p.title}</span></h3>
        {p.description && <p className="mt-1.5 line-clamp-2 max-w-xl text-[0.9375rem] text-muted">{p.description}</p>}
      </div>
      <span className="shrink-0 text-sm text-muted">{metaOf(p, false)}</span>
    </div>
  );
  return (
    <div className="grid gap-x-6 gap-y-12 md:grid-cols-12 md:gap-y-16">
      {projects.map((p, n) => {
        const i = n - 1;
        const wide = i % 4 === 0 || i % 4 === 3;
        const alone = n > 0 && i === projects.length - 2 && i % 2 === 0;
        const full = n === 0 || alone;
        const shape = n === 0 ? "aspect-video sm:aspect-[2.39/1]" : `aspect-video md:aspect-auto ${alone ? "md:h-[clamp(300px,42vw,620px)]" : "md:h-[clamp(230px,29vw,450px)]"}`;
        return (
          <Reveal key={p.id} as="card" delay={n ? (i % 2) * 0.1 : 0.05} className={full ? "md:col-span-12" : wide ? "md:col-span-7" : "md:col-span-5"}>
            <Card projects={projects} index={n}>
              <div className="lift">
                <Poster project={p} sizes={full ? "(min-width: 1560px) 1430px, 94vw" : "(min-width: 768px) 56vw, 94vw"} className={shape} />
                <span aria-hidden className="shade" /><Tag project={p} /><PlayMark />
              </div>
              {caption(p)}
            </Card>
          </Reveal>
        );
      })}
    </div>
  );
}

/** Episodes: runtime stamped on the frame and a scrubber that fills on hover. */
function LongForm({ projects }: Props) {
  const frame = (p: Work, sizes: string) => (
    <div className="lift">
      <Poster project={p} sizes={sizes} className="aspect-video" />
      <span aria-hidden className="shade" />
      <Tag project={p} />
      {p.duration && <span className="cap absolute bottom-4 right-3"><span className="rounded-sm bg-ink/90 px-2 py-1 font-pixel text-sm">{p.duration}</span></span>}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden rounded-b-sm bg-white/15"><span className="block h-full w-full origin-left scale-x-[.06] bg-red transition-transform duration-[1400ms] ease-out group-hover:scale-x-100" /></span>
    </div>
  );
  const [first, ...rest] = projects;
  return (
    <div className="space-y-14 md:space-y-20">
      <Reveal as="card">
        <Card projects={projects} index={0} className="grid items-end gap-6 lg:grid-cols-[1.9fr_1fr] lg:gap-10">
          {frame(first, "(min-width: 1024px) 62vw, 94vw")}
          <div className="cap lg:pb-2">
            <h3 className="text-[clamp(1.5rem,2.6vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.035em]">{first.title}</h3>
            {first.description && <p className="mt-4 line-clamp-5 text-muted">{first.description}</p>}
            {first.client && <p className="mt-4 text-[0.9375rem] text-muted">Made for {first.client}</p>}
            <p className="mt-6 text-[0.9375rem]"><span className="link">Watch the video</span></p>
          </div>
        </Card>
      </Reveal>
      {rest.length > 0 && (
        <div className={`grid gap-x-6 gap-y-12 sm:grid-cols-2 ${rest.length % 2 && rest.length > 1 ? "xl:grid-cols-3" : ""}`}>
          {rest.map((p, i) => (
            <Reveal key={p.id} as="card" delay={(i % 3) * 0.08}>
              <Card projects={projects} index={i + 1}>
                {frame(p, "(min-width: 640px) 46vw, 94vw")}
                <h3 className="cap mt-4 text-lg font-medium leading-snug tracking-[-0.02em]">{p.title}</h3>
                {p.description && <p className="cap mt-1.5 line-clamp-2 text-[0.9375rem] text-muted">{p.description}</p>}
              </Card>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

/** Splits n pictures into rows of one, two or three so that no row is left half empty. */
function rowsOf(n: number) {
  const rows: number[] = n === 2 ? [2] : [1];
  let left = n - rows[0];
  for (let size = 2; left > 0; size = size === 2 ? 3 : 2) {
    const take = left <= 3 ? left : left - size === 1 ? 5 - size : size;
    rows.push(take);
    left -= take;
  }
  return rows.flatMap((size) => Array<number>(size).fill(size));
}

const SPAN = ["", "sm:col-span-6", "sm:col-span-3", "sm:col-span-3 lg:col-span-2"];
const SIZES = ["", "(min-width: 1560px) 1430px, 94vw", "(min-width: 640px) 46vw, 94vw", "(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 94vw"];

/** Exhibition wall: large pictures in changing rows. Each keeps its own proportions and is never cropped. */
function Thumbnails({ projects }: Props) {
  const rows = rowsOf(projects.length);
  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-6 md:gap-5">
      {projects.map((p, i) => (
        <Reveal key={p.id} as="card" delay={rows[i] > 1 ? (i % rows[i]) * 0.09 : 0} className={SPAN[rows[i]]}>
          <Card projects={projects} index={i}>
            <div className="lift">
              <Poster project={p} natural sizes={SIZES[rows[i]]} />
              <span className="veil">
                <span className="min-w-0">
                  <span className="veil-line"><span className="block truncate text-lg font-medium tracking-[-0.02em]">{p.title}</span></span>
                  {metaOf(p) && <span className="veil-line"><span className="block truncate text-sm text-[#c4c4c4]">{metaOf(p)}</span></span>}
                </span>
                <span aria-hidden className="mark mark-in"><Maximize2 size={16} /></span>
              </span>
            </div>
            <span className="cap mt-2.5 block text-[0.9375rem] text-[#b4b4b4] [@media(hover:hover)]:hidden">{p.title}</span>
          </Card>
        </Reveal>
      ))}
    </div>
  );
}

/** Title cards: the name sits on the picture, long cuts run full width, short cuts pair up. */
function Trailers({ projects }: Props) {
  const [filter, setFilter] = useState<"short" | "long" | "all">("all");
  const shown = projects.filter((p) => filter === "all" || (p.format ?? "short") === filter);
  const options = [["all", "All Trailers"], ["short", "Short-Form"], ["long", "Long-Form"]] as const;
  const isShort = (p?: Work) => p && (p.format ?? "short") === "short";
  return (
    <>
      <div role="group" aria-label="Filter trailers" className="mb-8 flex gap-7 border-b border-line">
        {options.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
            className={`relative min-h-12 text-[0.9375rem] transition-colors duration-300 ${filter === value ? "text-white" : "text-muted hover:text-white"}`}>
            {label}
            {filter === value && <m.span layoutId="trailer-filter" transition={{ duration: 0.45, ease: EASE }} className="absolute inset-x-0 -bottom-px h-0.5 bg-red" />}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 md:gap-5" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((p, i) => {
            const pair = isShort(p) && (isShort(shown[i + 1]) || isShort(shown[i - 1]));
            return (
              <m.div key={p.id} layout="position" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE }} className={pair ? "" : "md:col-span-2"}>
                <Reveal as="card" delay={pair ? (i % 2) * 0.09 : 0}>
                  <Card projects={shown} index={i}>
                    <div className="lift">
                      <Poster project={p} sizes={pair ? "(min-width: 768px) 47vw, 94vw" : "94vw"} className={`aspect-[4/3] sm:aspect-video ${pair ? "" : "md:aspect-[21/9]"}`} />
                      <span aria-hidden className="cap pointer-events-none absolute inset-0 rounded-sm bg-gradient-to-t from-ink via-ink/50 via-45% to-transparent" />
                      <Tag project={p} />
                      <span className="cap pointer-events-none absolute inset-x-0 bottom-0 block p-5 md:p-9">
                        <span className={`display block text-balance ${pair ? "text-[clamp(1.75rem,3vw,3rem)]" : "text-[clamp(2rem,5.6vw,5.5rem)]"}`}>{p.title}</span>
                        <span aria-hidden className="mt-5 block h-px w-full origin-left scale-x-[.12] bg-white/60 transition-transform duration-[1200ms] ease-out group-hover:scale-x-100" />
                        <span className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 text-[0.9375rem]">
                          <span className="line-clamp-2 max-w-xl text-[#c4c4c4]">{p.description}</span>
                          <span className="text-[#c4c4c4]">{metaOf(p, false)}</span>
                        </span>
                      </span>
                    </div>
                  </Card>
                </Reveal>
              </m.div>
            );
          })}
        </AnimatePresence>
        {shown.length === 0 && <p className="py-16 text-muted md:col-span-2">No {filter === "short" ? "short-form" : "long-form"} trailers here yet.</p>}
      </div>
    </>
  );
}

/** Phone-shaped frames in a stepped row. */
function ShortForm({ projects }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4 lg:pb-14">
      {projects.map((p, i) => (
        <Reveal key={p.id} as="card" delay={(i % 4) * 0.08} className={i % 2 ? "lg:translate-y-14" : ""}>
          <Card projects={projects} index={i}>
            <div className="lift">
              <Poster project={p} sizes="(min-width: 1024px) 24vw, 47vw" className="aspect-[9/16]" />
              <span aria-hidden className="cap pointer-events-none absolute inset-0 rounded-sm bg-gradient-to-t from-ink/90 to-transparent to-50%" />
              <span className="cap absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3.5 md:p-5">
                <span className="min-w-0">
                  <span className="line-clamp-3 font-medium leading-tight tracking-[-0.02em] md:text-lg">{p.title}</span>
                  {metaOf(p) && <span className="mt-1.5 hidden truncate text-sm text-[#c4c4c4] sm:block">{metaOf(p)}</span>}
                </span>
                <span aria-hidden className="mark max-sm:hidden"><Play size={15} fill="currentColor" strokeWidth={0} /></span>
              </span>
            </div>
          </Card>
        </Reveal>
      ))}
    </div>
  );
}

const GALLERIES: Record<Layout, (p: Props) => ReactNode> = { cinematic: Cinematics, episode: LongForm, gallery: Thumbnails, trailer: Trailers, vertical: ShortForm };

export function Gallery({ layout, projects, atTop = false }: { layout: Layout; projects: Work[]; atTop?: boolean }) {
  const View = GALLERIES[layout];
  return <LeadContext value={atTop ? projects[0]?.id : undefined}><View projects={projects} /></LeadContext>;
}
