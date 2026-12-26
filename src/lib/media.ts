function parse(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

export function youtubeId(raw: string | undefined): string | null {
  const u = raw ? parse(raw) : null;
  if (!u) return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const id =
    host === "youtu.be"
      ? u.pathname.split("/")[1]
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? (u.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(u.pathname)?.[1])
        : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** The file behind any kind of Google Drive link: /file/d/ID, open?id=ID or uc?id=ID. Older files also carry a key. */
export function driveFile(raw: string | undefined): { id: string; key: string | null } | null {
  const u = raw ? parse(raw) : null;
  if (!u || !/^(drive|docs)\.google\.com$|^drive\.usercontent\.google\.com$/.test(u.hostname)) return null;
  const id = /\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/.exec(u.pathname)?.[1] ?? (/^\/(?:open|uc|download|thumbnail)$/.test(u.pathname) ? u.searchParams.get("id") : null);
  return id && /^[\w-]{10,}$/.test(id) ? { id, key: u.searchParams.get("resourcekey") } : null;
}

export const driveUrl = ({ id, key }: { id: string; key: string | null }, page: "view" | "preview") =>
  `https://drive.google.com/file/d/${id}/${page}${key ? `?resourcekey=${encodeURIComponent(key)}` : ""}`;

/** The plain address of a YouTube video, without the tracking bits that "Share" adds. Shorts stay Shorts, so they open upright. */
export function youtubeUrl(raw: string) {
  const id = youtubeId(raw);
  return id && (/\/shorts\//.test(raw) ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`);
}

export type Playable = { kind: "file"; src: string } | { kind: "embed"; src: string; vertical: boolean };

/** Turns a file path or a pasted link into something the player can show, or null if it can't be played on the site. */
export function playable(raw: string | undefined): Playable | null {
  if (!raw) return null;
  if (/^\/videos\/[^?#]+\.(mp4|webm)$/i.test(raw)) return { kind: "file", src: raw };
  const u = parse(raw);
  if (!u) return null;
  const yt = youtubeId(raw);
  if (yt) return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, vertical: u.pathname.startsWith("/shorts/") };
  const host = u.hostname.replace(/^www\./, "");
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const [, id, hash] = /(\d{6,})(?:\/([0-9a-f]+))?/.exec(u.pathname) ?? [];
    const h = hash ?? u.searchParams.get("h");
    return id ? { kind: "embed", src: `https://player.vimeo.com/video/${id}?dnt=1${h ? `&h=${encodeURIComponent(h)}` : ""}`, vertical: false } : null;
  }
  if (host === "streamable.com") {
    const id = /^\/(?:e\/)?([a-z0-9]+)$/i.exec(u.pathname)?.[1];
    return id ? { kind: "embed", src: `https://streamable.com/e/${id}`, vertical: false } : null;
  }
  const drive = driveFile(raw);
  if (drive) return { kind: "embed", src: driveUrl(drive, "preview"), vertical: false };
  if (host.endsWith("google.com")) return null;
  return /\.(mp4|webm)$/i.test(u.pathname) ? { kind: "file", src: u.href } : null;
}

/** Videos the admin can cut a hover clip from: files, Google Drive and direct links. YouTube plays its own player on hover. */
export const clippable = (video: string | undefined) => Boolean(video) && (Boolean(driveFile(video)) || playable(video)?.kind === "file");

export const DURATION = /^\d{1,3}(:[0-5]\d){1,2}$/;

/** 750 seconds to "12:30". */
export function formatDuration(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export const formatDate = (d: string | undefined) =>
  d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" }) : null;
