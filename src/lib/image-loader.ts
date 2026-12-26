import { BASE } from "./site";

/** GitHub Pages can't resize images on request, so this picks one of the copies made at build time. */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  if (src.startsWith("/optimized/")) return `${BASE}${src}-${width}.webp`;
  return src.startsWith("/") ? BASE + src : src;
}
