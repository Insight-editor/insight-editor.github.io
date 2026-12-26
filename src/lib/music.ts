import type { Project } from "./types";

/** Background music in public/audio. All of it was made for this site, so there is nothing to license. */
export const THEMES = [
  { id: "calm", name: "Calm", about: "Slow, soft pads" },
  { id: "dark", name: "Dark", about: "Deep and tense" },
  { id: "epic", name: "Epic", about: "Drums and strings" },
  { id: "adventure", name: "Adventure", about: "Light and hopeful" },
  { id: "chill", name: "Chill", about: "Relaxed beat" },
] as const;

export type Theme = (typeof THEMES)[number]["id"];
export const isTheme = (v: unknown): v is Theme => THEMES.some((t) => t.id === v);
export const musicFile = (theme: Theme) => `/audio/${theme}.m4a`;

/** What fits a category, best first. */
const FITS: Record<string, Theme[]> = {
  cinematics: ["calm", "dark", "epic"], trailers: ["epic", "adventure", "dark"], "long-form": ["adventure", "chill", "epic"], "short-form": ["chill", "adventure", "epic"], thumbnails: ["chill", "calm", "adventure"],
};
/** Picks a fitting theme; asked again, it picks another one. */
export function pickTheme(category: string, now?: string): Theme {
  const fits = FITS[category] ?? THEMES.map((t) => t.id);
  return fits[(fits.indexOf(now as Theme) + 1) % fits.length];
}

/** The music of a project and how loud it is: chosen in the admin, or else Calm for cinematics without sound. */
export function musicOf(p: Project): { theme: Theme; level: number } | null {
  if (p.music === "none") return null;
  // Under a video that has (or may have) its own sound, the music stays in the background.
  if (isTheme(p.music)) return { theme: p.music, level: p.silent || p.category === "thumbnails" ? 0.8 : 0.3 };
  return p.silent && p.category === "cinematics" ? { theme: "calm", level: 0.8 } : null;
}
