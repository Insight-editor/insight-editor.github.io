"use client";

import { Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import { driveFile, driveUrl, playable, youtubeId } from "@/lib/media";
import { asset } from "@/lib/site";
import { loadMusic, needsMusic, playAloud, setSound, startMusic, stopMusic, useSound } from "@/lib/sound";
import type { Work } from "@/lib/types";

/** Id of the project whose picture is in view when the page opens; it skips lazy loading. */
export const LeadContext = createContext<string | undefined>(undefined);

/** What plays while the card is hovered. */
function previewOf(project: Work): { kind: "file" | "youtube"; src: string } | null {
  if (project.preview) return { kind: "file", src: asset(project.preview) };
  const id = youtubeId(project.video) ?? youtubeId(project.youtube);
  if (id) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&disablekb=1&fs=0&enablejsapi=1` };
  const play = playable(project.video);
  return play?.kind === "file" ? { kind: "file", src: asset(play.src) } : null;
}

const warmed = new Set<string>();

/** Opens Google Drive's player out of sight, once, so that its code is already here if the visitor clicks. */
function warm(src: string) {
  if (warmed.has(src)) return;
  warmed.add(src);
  const el = document.createElement("iframe");
  el.src = src;
  el.tabIndex = -1;
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:fixed;left:0;bottom:0;width:320px;height:180px;border:0;opacity:0;pointer-events:none;z-index:-1";
  document.body.append(el);
  setTimeout(() => el.remove(), 20_000);
}

/** Poster image. The video starts as soon as the mouse is on the card: its clip is loaded while the card is in view. */
export function Poster({ project, sizes, className = "", natural = false }: { project: Work; sizes: string; className?: string; natural?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false);
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const { picture } = project;
  const loading = useContext(LeadContext) === project.id ? "eager" : "lazy";
  const preview = previewOf(project);
  const kind = preview?.kind;
  const drive = driveFile(project.video);
  const slow = drive && !youtubeId(project.youtube) && driveUrl(drive, "preview");
  const music = needsMusic(project);
  const sound = useSound();
  // The first click on the page itself allows sound, so the speaker acts on what it showed before the click.
  const shown = useRef(false);

  useEffect(() => {
    if (!kind || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = box.current!;
    const card = el.closest<HTMLElement>(".card") ?? el;
    let timer: ReturnType<typeof setTimeout>, warming: ReturnType<typeof setTimeout>;
    // YouTube's player is heavy, so it isn't started for a mouse that only passes by.
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") { timer = setTimeout(() => setHover(true), kind === "youtube" ? 140 : 0); if (slow) warming = setTimeout(() => warm(slow), 250); } };
    const leave = () => { clearTimeout(timer); clearTimeout(warming); setHover(false); setPlaying(false); };
    if (kind === "youtube") preconnect("https://www.youtube-nocookie.com");
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    const click = (e: MouseEvent) => { if (!(e.target as Element).closest("[data-speaker]")) leave(); };
    card.addEventListener("click", click);
    return () => {
      clearTimeout(timer);
      clearTimeout(warming);
      io.disconnect();
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
      card.removeEventListener("click", click);
    };
  }, [kind, slow]);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (hover) {
      el.currentTime = 0;
      if (music) el.play().catch(() => {});
      else playAloud(el);
    } else el.pause();
  }, [hover, near, music]);

  useEffect(() => {
    if (!music || !hover || !sound) return;
    startMusic();
    return stopMusic;
  }, [music, hover, sound]);
  // The speaker works at once, without starting the clip again.
  useEffect(() => { if (hover && !music && video.current && !video.current.paused) video.current.muted = !sound; }, [hover, music, sound]);
  useEffect(() => { if (music && near) loadMusic(); }, [music, near]);

  // YouTube reports when the picture really moves; until then the poster stays on top. It starts silent, which is always
  // allowed, and gets its sound once it plays.
  useEffect(() => {
    if (!hover || kind !== "youtube") return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      if (/"playerState":1\b|"event":"onStateChange","info":1\b/.test(e.data)) {
        setPlaying(true);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [hover, kind]);

  useEffect(() => {
    if (kind !== "youtube" || !playing) return;
    for (const [func, args] of sound ? [["setVolume", [70]], ["unMute", []]] : [["mute", []]]) frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }, [kind, playing, sound]);

  const look = `transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`;
  return (
    <div ref={box} className={`media ${className}`} data-playing={playing || undefined} style={picture?.blur ? { backgroundImage: `url("${picture.blur}")` } : undefined}>
      {picture && (natural ? (
        <Image src={picture.src} alt={project.title} width={picture.width} height={picture.height} sizes={sizes} loading={loading} className="h-auto w-full" />
      ) : (
        <Image src={picture.src} alt={project.title} fill sizes={sizes} loading={loading} className="object-cover" />
      ))}
      {kind === "file" && (near || hover) && (
        <video ref={video} src={preview!.src} muted loop playsInline preload={project.preview ? "auto" : "metadata"} aria-hidden tabIndex={-1} onPlaying={() => setPlaying(true)} className={`absolute inset-0 h-full w-full object-cover ${look}`} />
      )}
      {kind === "youtube" && hover && (
        <span aria-hidden className={`yt-fill ${look}`}>
          <iframe ref={frame} src={preview!.src} title="" tabIndex={-1} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" className={/\/shorts\//.test(project.video ?? "") ? "is-tall" : ""}
            onLoad={(e) => e.currentTarget.contentWindow?.postMessage('{"event":"listening","id":1}', "*")} />
        </span>
      )}
      {/* Part of the card's button, so it isn't a button itself; it only matters to a mouse that is on the picture. */}
      {hover && (
        <span data-speaker aria-hidden title={sound ? "Mute" : "Turn sound on"} className="speaker"
          onPointerDown={() => { shown.current = sound; }} onClick={(e) => { e.stopPropagation(); setSound(!shown.current); }}>
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </span>
      )}
    </div>
  );
}
