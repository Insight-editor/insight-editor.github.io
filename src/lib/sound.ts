import { useEffect, useSyncExternalStore } from "react";
import { musicFile, musicOf, type Theme } from "./music";
import { asset } from "./site";
import type { Project } from "./types";

/**
 * Whether hovered videos may be heard. Browsers keep a page silent until the visitor has clicked or pressed a key
 * somewhere on it, so "on" means: the visitor hasn't turned it off, and the browser allows it by now.
 */
const KEY = "hover-sound";
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
let choice: boolean | undefined;
let clicked = false;

export function soundWanted() {
  if (choice === undefined) try { choice = localStorage.getItem(KEY) !== "off"; } catch { choice = true; }
  return choice;
}
const allowed = () => navigator.userActivation?.hasBeenActive ?? clicked;
export const soundOn = () => soundWanted() && allowed();

export function setSound(on: boolean) {
  choice = on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private window: kept until the page closes */ }
  tell();
}

const onFirst = () => { clicked = true; tell(); };
function subscribe(f: () => void) {
  listeners.add(f);
  if (listeners.size === 1) for (const e of ["click", "keydown"]) window.addEventListener(e, onFirst, { once: true });
  return () => { listeners.delete(f); };
}
export const useSound = () => useSyncExternalStore(subscribe, soundOn, () => false);

type Track = { el: HTMLAudioElement; wanted: boolean; fading?: ReturnType<typeof setInterval> };
const tracks = new Map<Theme, Track>();

/** One player per theme for the whole site, so the music carries on from the card into the pop-up. */
export function loadMusic(theme: Theme) {
  let t = tracks.get(theme);
  if (t) return t;
  const el = new Audio(asset(musicFile(theme)));
  el.preload = "auto";
  el.loop = true;
  el.volume = 0;
  tracks.set(theme, t = { el, wanted: false });
  // Nobody wants music from a tab they can't see.
  const track = t;
  document.addEventListener("visibilitychange", () => { if (document.hidden) el.pause(); else if (track.wanted) el.play().catch(() => {}); });
  return t;
}
function fade(t: Track, to: number, ms: number, then?: () => void) {
  const from = t.el.volume, start = performance.now();
  clearInterval(t.fading);
  t.fading = setInterval(() => {
    const part = Math.min(1, (performance.now() - start) / ms);
    t.el.volume = from + (to - from) * part;
    if (part === 1) { clearInterval(t.fading); then?.(); }
  }, 30);
}
export function startMusic(theme: Theme, level: number) {
  const t = loadMusic(theme);
  t.wanted = true;
  t.el.play().then(() => { if (t.wanted) fade(t, level, 700); }, () => {});
}
export function stopMusic(theme: Theme) {
  const t = tracks.get(theme);
  if (!t?.wanted) return;
  t.wanted = false;
  fade(t, 0, 350, () => t.el.pause());
}

/** Plays a project's music while "on" is true and the visitor wants sound. */
export function useMusic(project: Project | undefined, on: boolean) {
  const sound = useSound();
  const { theme, level } = (project && musicOf(project)) ?? {};
  useEffect(() => {
    if (!theme || !on || !sound) return;
    startMusic(theme, level!);
    return () => stopMusic(theme);
  }, [theme, level, on, sound]);
}

/** Starts a video with sound if the visitor and the browser allow it, and without it otherwise. */
export function playAloud(el: HTMLVideoElement) {
  el.muted = !soundWanted();
  el.volume = 0.7;
  el.play().catch((e: Error) => {
    if (e.name !== "NotAllowedError") return;
    el.muted = true;
    el.play().catch(() => {});
  });
}
