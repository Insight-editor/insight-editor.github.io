import type { Theme } from "./music";

export type Layout = "cinematic" | "episode" | "gallery" | "trailer" | "vertical";

export type Category = {
  slug: string;
  name: string;
  short: string;
  nav: string;
  layout: Layout;
  still: string;
  intro: string;
  empty: string;
  homeLimit: number;
  types: string[];
};

/** One entry of src/data/projects.json. Everything after "category" is optional. */
export type Project = {
  id: string;
  title: string;
  category: string;
  /** Server trailers only. */
  format?: "short" | "long";
  /** "/images/file.jpg" inside public. Videos on YouTube can leave it out. */
  thumbnail?: string;
  /** "/videos/file.mp4" inside public, or a YouTube, Vimeo, Streamable, Google Drive or .mp4 link. */
  video?: string;
  /** A few seconds that play while the card is hovered. The admin makes it. */
  preview?: string;
  /** The video has no sound, so in Cinematics soft music plays with it. The admin finds this out. */
  silent?: boolean;
  /** Background music, or "none". Left out, only cinematics without sound get some. */
  music?: Theme | "none";
  /** Adds a "Watch on YouTube" button when the video itself is hosted elsewhere. */
  youtube?: string;
  description?: string;
  client?: string;
  type?: string;
  duration?: string;
  date?: string;
  featured?: boolean;
  /** false keeps it off the website. */
  published?: boolean;
  order?: number;
};

/** One Fiverr order in .private/orders.json. That file stays on this computer: it is never published or pushed. */
export type Order = {
  /** "FO4235C8CE686" */
  id: string;
  /** Private, unless showClient is on. */
  client?: string;
  showClient?: boolean;
  /** The client agreed to the work being shown here. */
  permission?: boolean;
  title: string;
  category: string;
  format?: "short" | "long";
  description?: string;
  video?: string;
  thumbnail?: string;
  duration?: string;
  date?: string;
  featured?: boolean;
  music?: Theme | "none";
  /** The project on the website that was made from this order. */
  project?: string;
  added: string;
};

/** An image after the build step: resized WebP copies live at `${src}-${width}.webp`. */
export type Picture = { src: string; width: number; height: number; blur?: string };

export type Work = Project & { picture: Picture | null };

export type SiteDetails = {
  display_name: string;
  headline: string;
  bio: string;
  approach: string;
  avatar: string;
  hero_video: string;
  email: string;
  web3forms_key: string;
  fiverr_url: string;
  youtube_url: string;
  discord_url: string;
  x_url: string;
  instagram_url: string;
};
