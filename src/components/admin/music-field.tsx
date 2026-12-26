"use client";

import { Play, Shuffle, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isTheme, musicFile, pickTheme, THEMES } from "@/lib/music";
import type { Project } from "@/lib/types";

export type MusicChoice = NonNullable<Project["music"]> | "";

/** Background music: nothing, a theme, or one picked for the category. A chosen theme plays right away. */
export function MusicField({ value, category, onChange }: { value: MusicChoice; category: string; onChange: (value: MusicChoice) => void }) {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const stop = () => { player.current?.pause(); setPlaying(false); };
  useEffect(() => () => player.current?.pause(), []);
  const listen = (theme: MusicChoice) => {
    stop();
    if (!isTheme(theme)) return;
    const el = (player.current ??= new Audio());
    el.src = musicFile(theme);
    el.volume = 0.7;
    el.onended = () => setPlaying(false);
    el.play().then(() => setPlaying(true), () => {});
  };
  const choose = (theme: MusicChoice) => { onChange(theme); listen(theme); };
  const options: [MusicChoice, string][] = [["", "Automatic"], ["none", "No music"], ...THEMES.map((t): [MusicChoice, string] => [t.id, t.name])];
  const chosen = THEMES.find((t) => t.id === value);
  return (
    <fieldset>
      <legend className="label">Background music (optional)</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, name]) => (
          <label key={id} className={`chip ${value === id ? "is-on" : ""}`}><input type="radio" name="music" className="sr-only" checked={value === id} onChange={() => choose(id)} />{name}</label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="btn btn-line !min-h-10 !px-4 !text-sm" onClick={() => choose(pickTheme(category, value))}><Shuffle size={15} /> Pick one for me</button>
        {chosen && <button type="button" className="btn btn-line !min-h-10 !px-4 !text-sm" onClick={() => (playing ? stop() : listen(value))}>{playing ? <><Square size={13} fill="currentColor" /> Stop</> : <><Play size={14} fill="currentColor" /> Listen</>}</button>}
      </div>
      <p className="hint">{chosen ? `${chosen.name}: ${chosen.about.toLowerCase()}. It plays quietly under a video that has its own sound.`
        : value === "none" ? "Nothing is added, also when the video has no sound."
        : "Only cinematics without sound get music (Calm). Everything else stays as it is."} All themes are original and free of copyright claims.</p>
    </fieldset>
  );
}
