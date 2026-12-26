"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Volume2, VolumeX, X } from "lucide-react";
import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import imageLoader from "@/lib/image-loader";
import { driveFile, formatDate, playable, youtubeId } from "@/lib/media";
import { asset, categoryBySlug } from "@/lib/site";
import { needsMusic, playAloud, setSound, startMusic, stopMusic, useSound } from "@/lib/sound";
import type { Work } from "@/lib/types";

type Open = (items: Work[], index: number) => void;
const ViewerContext = createContext<Open>(() => {});
export const useViewer = () => useContext(ViewerContext);

export const metaOf = (p: Work, withType = true) =>
  [
    p.format && (p.format === "short" ? "Short-form" : "Long-form"),
    withType && p.type,
    p.client && `For ${p.client}`,
    p.duration,
    formatDate(p.date),
  ].filter(Boolean).join(", ");

const layoutOf = (p: Work) => categoryBySlug(p.category)?.layout;
/** YouTube goes before Google Drive, which stops playing a video for a while once many people have watched it. */
const playOf = (p: Work) => (layoutOf(p) === "gallery" ? null : ((driveFile(p.video) && playable(p.youtube)) || playable(p.video) || playable(p.youtube)));

function ratioOf(p: Work) {
  const play = playOf(p);
  if (play && ((play.kind === "embed" && play.vertical) || layoutOf(p) === "vertical")) return 9 / 16;
  if (play?.kind === "embed" || !p.picture) return 16 / 9;
  return p.picture.width / p.picture.height;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cardPicture = (id: string) => document.querySelector(`main [data-project="${CSS.escape(id)}"] .media`);

/** Moves the big frame from (or back to) the exact place of the picture in the gallery. */
function fly(frame: HTMLElement, id: string, back = false) {
  const from = cardPicture(id)?.getBoundingClientRect();
  if (calm() || !from || from.bottom < 0 || from.top > innerHeight || !from.width) return null;
  const to = frame.getBoundingClientRect();
  const s = Math.max(from.width / to.width, from.height / to.height);
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  const away = {
    transform: `translate(${x}px, ${y}px) scale(${s})`,
    clipPath: `inset(${(to.height - from.height / s) / 2}px ${(to.width - from.width / s) / 2}px round 4px)`,
  };
  const home = { transform: "none", clipPath: "inset(0px round 4px)" };
  return frame.animate(back ? [home, away] : [away, home], { duration: back ? 420 : 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: back ? "forwards" : "none" });
}

// The page inside Drive's frame needs a moment after loading to draw its player: hence the 700 ms below.
/** The hover clip, still moving while the real player gets ready. */
function Clip({ project, hidden, aloud = false }: { project: Work; hidden: boolean; aloud?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (hidden) el?.pause();
    else if (el && aloud) playAloud(el);
    else el?.play().catch(() => {});
  }, [hidden, aloud]);
  if (!project.preview) return null;
  return <video ref={ref} src={asset(project.preview)} muted loop autoPlay playsInline aria-hidden tabIndex={-1} onPlaying={() => setMoving(true)} className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${moving && !hidden ? "opacity-100" : "opacity-0"}`} />;
}

/**
 * Google Drive's player can't be started from outside and takes a few seconds to load. Until then the hover clip plays
 * on top. After that Drive's own player is shown as it is, so that a click never lands on something the visitor can't see.
 */
function DrivePlayer({ project, src }: { project: Work; src: string }) {
  const [ready, setReady] = useState(false);
  return (
    <>
      <iframe src={src} title={project.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setTimeout(() => setReady(true), 700)} className="absolute inset-0 h-full w-full border-0 bg-black" />
      <div aria-hidden data-cover={ready ? "gone" : "loading"} className={`absolute inset-0 transition-opacity duration-300 ${ready ? "pointer-events-none opacity-0" : ""}`}>
        {project.picture && <Image src={project.picture.src} alt="" fill loading="eager" sizes="94vw" className="object-cover" />}
        <Clip project={project} hidden={ready} aloud={!needsMusic(project)} />
        <span className="absolute inset-0 grid place-items-center">
          <span className="flex min-h-14 items-center gap-3 rounded-sm bg-white px-6 font-medium text-ink"><span className="waiting" /> Loading video</span>
        </span>
      </div>
    </>
  );
}

function Player({ project }: { project: Work }) {
  const [shown, setShown] = useState(false);
  const play = playOf(project);
  if (!play) return null;
  if (play.kind === "embed" && play.src.startsWith("https://drive.google.com/")) return <DrivePlayer project={project} src={play.src} />;
  const look = `absolute inset-0 h-full w-full border-0 bg-black transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`;
  // The click that opened this is a request to watch, so the video starts right away.
  return (
    <>
      <Clip project={project} hidden={shown} />
      {play.kind === "embed" ? (
        <iframe src={youtubeId(project.video) || youtubeId(project.youtube) ? `${play.src}&autoplay=1` : play.src} title={project.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setShown(true)} className={look} />
      ) : (
        <video src={asset(play.src)} controls autoPlay playsInline preload="auto" onPlaying={() => setShown(true)} onError={() => setShown(true)}
          ref={(el) => { if (el) setTimeout(() => { if (el.isConnected && el.paused) setShown(true); }, 2500); }} className={`${look} object-contain`} />
      )}
    </>
  );
}

type State = { items: Work[]; index: number; step: number };

export function ViewerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [closing, setClosing] = useState(false);
  const [settled, setSettled] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const project = state?.items[state.index];
  const isOpen = state !== null;
  const sound = useSound();
  const music = Boolean(project && needsMusic(project)) && !closing;

  useEffect(() => {
    if (!music || !sound) return;
    startMusic();
    return stopMusic;
  }, [music, sound]);

  const open = useCallback<Open>((items, index) => { setClosing(false); setState({ items, index, step: 0 }); }, []);
  const step = (by: number) => { if (!closing) setState((s) => s && { ...s, step: by, index: (s.index + by + s.items.length) % s.items.length }); };
  const close = () => {
    if (!project || closing) return;
    setSettled(false);
    setClosing(true);
    const end = () => { dialog.current?.close(); setState(null); setClosing(false); };
    const flight = frame.current && fly(frame.current, project.id, true);
    if (flight) flight.finished.then(end, end);
    else {
      frame.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" });
      setTimeout(end, 240);
    }
  };

  useLayoutEffect(() => {
    if (!isOpen || !project) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    if (frame.current) fly(frame.current, project.id);
    // Only when the viewer opens; moving between projects has its own animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // The player starts loading while the frame is still flying. The short wait skips projects that are only passed with the arrow keys.
  useEffect(() => {
    if (!state) return;
    setSettled(false);
    const t = setTimeout(() => setSettled(true), calm() ? 0 : 160);
    for (const by of [1, -1]) {
      const next = state.items[(state.index + by + state.items.length) % state.items.length];
      if (next.picture) new window.Image().src = imageLoader({ src: next.picture.src, width: 1440 });
    }
    return () => clearTimeout(t);
  }, [state]);

  const youtube = project && [project.youtube, project.video].find((v) => youtubeId(v));
  const ratio = project ? ratioOf(project) : 1;
  return (
    <ViewerContext value={open}>
      {children}
      <dialog
        ref={dialog}
        className="viewer"
        data-closing={closing || undefined}
        aria-label={project ? project.title : "Project"}
        onCancel={(e) => { e.preventDefault(); close(); }}
        onClose={() => { setState(null); setClosing(false); }}
        onKeyDown={(e) => {
          // Arrow keys belong to the player while it has focus.
          if ((e.target as HTMLElement).tagName === "VIDEO" || !state || state.items.length < 2) return;
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {project && state && (
          <div className="flex h-full flex-col">
            <div aria-hidden className="viewer-bg" />
            <div className="viewer-bar flex h-16 shrink-0 items-center justify-between px-[3vw]">
              <span className="font-pixel text-sm text-muted">{state.items.length > 1 ? `${state.index + 1} / ${state.items.length}` : ""}</span>
              <div className="flex items-center gap-2">
                {project && needsMusic(project) && <button type="button" onClick={() => setSound(!sound)} aria-pressed={sound} className="flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm text-[#c8c8c8] transition-colors hover:text-white">{sound ? <Volume2 size={18} /> : <VolumeX size={18} />} {sound ? "Music on" : "Music off"}</button>}
              <button type="button" onClick={close} className="-mr-2 flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm text-[#c8c8c8] transition-colors hover:text-white">Close <X size={20} /></button>
              </div>
            </div>
            <div className="grid min-h-0 flex-1 place-items-center" onClick={(e) => e.target === e.currentTarget && close()}>
              <div key={project.id} ref={frame} className={`viewer-frame ${state.step ? "is-step" : ""}`}
                style={{ aspectRatio: ratio, width: `min(94vw, calc((100dvh - 11rem) * ${ratio}))`, "--from": `${state.step * 2.5}rem`, backgroundImage: project.picture?.blur ? `url("${project.picture.blur}")` : undefined } as React.CSSProperties}>
                {project.picture && <Image src={project.picture.src} alt={project.title} fill loading="eager" sizes="94vw" className={playOf(project) ? "object-cover" : "object-contain"} />}
                {settled && !closing && <Player key={project.id} project={project} />}
              </div>
            </div>
            <div className="viewer-bar flex min-h-28 shrink-0 items-center justify-between gap-6 px-[3vw] py-4">
              <div key={project.id} className="viewer-text min-w-0">
                <h2 className="truncate text-lg font-medium tracking-[-0.02em] md:text-xl">{project.title}</h2>
                {project.description && <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-[#b4b4b4]">{project.description}</p>}
                {metaOf(project) && <p className="mt-1 truncate text-sm text-muted">{metaOf(project)}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {playOf(project) && youtube && (
                  <a href={youtube} target="_blank" rel="noopener" className="btn btn-line !min-h-11 !px-4 !text-sm"><span className="max-sm:sr-only">Watch on </span>YouTube <ArrowUpRight size={15} className="out" /></a>
                )}
                {state.items.length > 1 && (
                  <>
                    <button type="button" onClick={() => step(-1)} aria-label="Previous project" className="step"><ArrowLeft size={18} /></button>
                    <button type="button" onClick={() => step(1)} aria-label="Next project" className="step"><ArrowRight size={18} /></button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </ViewerContext>
  );
}
