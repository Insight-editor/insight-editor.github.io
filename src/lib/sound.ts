import { useSyncExternalStore } from "react";
import { asset, categoryBySlug } from "./site";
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

/** Cinematics without any sound of their own get soft music. */
export const needsMusic = (p: Project) => Boolean(p.silent) && categoryBySlug(p.category)?.layout === "cinematic";

let track: HTMLAudioElement | undefined;
let fading: ReturnType<typeof setInterval> | undefined;
let wanted = false;

/** One player for the whole site, so the music carries on from the card into the pop-up. */
export function loadMusic() {
  if (track) return track;
  track = new Audio(asset("/audio/ambient.m4a"));
  track.preload = "auto";
  track.loop = true;
  track.volume = 0;
  // Nobody wants music from a tab they can't see.
  document.addEventListener("visibilitychange", () => { if (document.hidden) track!.pause(); else if (wanted) track!.play().catch(() => {}); });
  return track;
}
function fade(to: number, ms: number, then?: () => void) {
  const el = loadMusic(), from = el.volume, start = performance.now();
  clearInterval(fading);
  fading = setInterval(() => {
    const part = Math.min(1, (performance.now() - start) / ms);
    el.volume = from + (to - from) * part;
    if (part === 1) { clearInterval(fading); then?.(); }
  }, 30);
}
export function startMusic() {
  if (!soundOn()) return;
  wanted = true;
  loadMusic().play().then(() => { if (wanted) fade(0.8, 700); }, () => {});
}
export function stopMusic() {
  if (!wanted) return;
  wanted = false;
  fade(0, 350, () => track?.pause());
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
