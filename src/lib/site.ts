import categories from "@/data/categories.json";
import type { Category } from "./types";

export const BRAND = "INSIGHTEDITOR";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
/** "" on USERNAME.github.io, "/repository" on a project page. Set by the deploy workflow. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const CATEGORIES = categories as Category[];
export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);

export const NAV = [
  { href: "/", label: "Home", id: "home" },
  ...CATEGORIES.map((c) => ({ href: `/${c.slug}/`, label: c.nav, id: c.slug })),
  { href: "/about/", label: "About", id: "about" },
  { href: "/contact/", label: "Contact", id: "contact" },
];

/** "/about/" and "/about" are the same page. */
export const cleanPath = (href: string) => href.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";

/** Address of a file in the public folder. */
export const asset = (path: string) => (path.startsWith("/") ? BASE + path : path);

/** Keeps "Long-Form" on one line in large headings. */
export const unbroken = (name: string) => name.replace(/(\w)-(\w)/g, "$1-\u2060$2");
