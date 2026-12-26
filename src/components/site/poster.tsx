"use client";

import Image from "next/image";
import { createContext, useContext, useRef, useState } from "react";
import { playable } from "@/lib/media";
import { asset } from "@/lib/site";
import type { Work } from "@/lib/types";

/** Id of the project whose picture is in view when the page opens; it skips lazy loading. */
export const LeadContext = createContext<string | undefined>(undefined);

/** Poster image; videos hosted as files also play a silent preview while hovered. */
export function Poster({ project, sizes, className = "", natural = false }: { project: Work; sizes: string; className?: string; natural?: boolean }) {
  const [preview, setPreview] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { picture } = project;
  const loading = useContext(LeadContext) === project.id ? "eager" : "lazy";
  const play = playable(project.video);
  const file = play?.kind === "file" ? asset(play.src) : null;

  const start = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !file || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer.current = setTimeout(() => setPreview(true), 220);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setPreview(false);
    setPlaying(false);
  };

  return (
    <div className={`media ${className}`} onPointerEnter={start} onPointerLeave={stop}
      style={picture?.blur ? { backgroundImage: `url("${picture.blur}")` } : undefined}>
      {picture && (natural ? (
        <Image src={picture.src} alt={project.title} width={picture.width} height={picture.height} sizes={sizes} loading={loading} className="h-auto w-full" />
      ) : (
        <Image src={picture.src} alt={project.title} fill sizes={sizes} loading={loading} className="object-cover" />
      ))}
      {preview && file && (
        <video src={file} muted loop autoPlay playsInline aria-hidden onPlaying={() => setPlaying(true)}
          className={`absolute inset-0 h-full w-full object-cover ${playing ? "opacity-100" : "opacity-0"}`} />
      )}
    </div>
  );
}
