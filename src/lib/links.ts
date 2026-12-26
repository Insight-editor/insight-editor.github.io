import "server-only";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { publicFile } from "./content";
import { driveFile, driveUrl, youtubeId, youtubeUrl } from "./media";

export type LinkCheck =
  | { ok: true; name: string; kind: "video" | "image"; from: "drive" | "youtube" }
  /** certain: the service said no. Otherwise it just couldn't be checked, for example without internet. */
  | { ok: false; error: string; certain: boolean };

const no = (error: string, certain = true): LinkCheck => ({ ok: false, error, certain });
const decode = (s: string) => s.replace(/&(#39|quot|lt|gt|amp);/g, (_, e: string) => ({ "#39": "'", quot: '"', lt: "<", gt: ">", amp: "&" })[e]!);

/**
 * Opens the file's public page the way a visitor would: without signing in. That is the check that matters,
 * and it needs no Google account, API key or password.
 */
async function checkDrive(raw: string): Promise<LinkCheck> {
  if (/\/folders\//.test(raw)) return no("This link opens a folder. In Drive, right-click the file itself, choose Share, then Copy link.");
  if (/docs\.google\.com\/(document|spreadsheets|presentation|forms)/.test(raw)) return no("This link opens a Google document. Use the link of a video or image file.");
  const file = driveFile(raw);
  if (!file) return no("This isn’t a Google Drive file link. It should look like https://drive.google.com/file/d/…/view");
  let res: Response, page: string;
  try {
    res = await fetch(driveUrl(file, "view"), { redirect: "manual", signal: AbortSignal.timeout(12_000) });
    page = res.status === 200 ? await res.text() : "";
  } catch {
    return no("Couldn’t reach Google Drive. Check your internet connection and try again.", false);
  }
  if (res.status === 404) return no("Google Drive has no file at this link. It may have been deleted, or the link is incomplete.");
  if (res.status === 429 || res.status >= 500) return no("Google Drive isn’t answering right now. Try again in a minute.", false);
  const name = decode(/property="og:title" content="([^"]*)"/.exec(page)?.[1] ?? "");
  if (!name) return no("This file is private. In Drive open Share, set General access to “Anyone with the link”, then check again.");
  const type = /"(video|image)(?:\\?\/)[\w.+-]+"/.exec(page)?.[1] ?? /\b(video|image)\\?\/[a-z0-9.+-]+/.exec(page)?.[1];
  const kind = /\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(name) ? "video" : /\.(png|jpe?g|webp|avif)$/i.test(name) ? "image" : type;
  return kind === "video" || kind === "image" ? { ok: true, name, kind, from: "drive" } : no(`“${name}” isn’t a video or an image.`);
}

/** YouTube's public answer about a link: public and unlisted videos have one, private and deleted ones don't. */
async function checkYoutube(raw: string): Promise<LinkCheck> {
  const url = youtubeUrl(raw);
  if (!url) return no("This YouTube link isn’t a single video. Open the video itself and copy its link.");
  let res: Response;
  try {
    res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(12_000) });
  } catch {
    return no("Couldn’t reach YouTube. Check your internet connection and try again.", false);
  }
  if (res.status === 401 || res.status === 403) return no("YouTube won’t play this video on other websites. In YouTube Studio, set Visibility to Public or Unlisted and turn on Allow embedding.");
  if (res.status === 400 || res.status === 404) return no("YouTube has no video at this link. It may be deleted, or the link is incomplete.");
  if (!res.ok) return no("YouTube isn’t answering right now. Try again in a minute.", false);
  const { title } = (await res.json().catch(() => ({}))) as { title?: string };
  return { ok: true, name: title?.trim() || "YouTube video", kind: "video", from: "youtube" };
}

export const isYoutube = (raw: string) => Boolean(youtubeId(raw)) || /^https:\/\/([\w-]+\.)*(youtube\.com|youtu\.be)(\/|$)/.test(raw);

export const checkLink = (raw: string) => (isYoutube(raw) ? checkYoutube(raw) : checkDrive(raw));

const FORMATS: Record<string, string> = { jpeg: "jpg", png: "png", webp: "webp", heif: "avif" };

/** Copies one picture into public/images. Pictures are small, and the website makes its own resized versions. */
export async function savePicture(raw: string, name: string): Promise<string> {
  const drive = driveFile(raw);
  const url = drive ? `https://drive.google.com/thumbnail?id=${drive.id}&sz=w2560${drive.key ? `&resourcekey=${encodeURIComponent(drive.key)}` : ""}` : raw;
  if (!URL.canParse(url) || new URL(url).protocol !== "https:") throw new Error("The thumbnail link should start with https://");
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res?.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new Error("The thumbnail link doesn’t open an image. Use a direct image link, or upload the picture.");
  if (Number(res.headers.get("content-length")) > 30 * 1048576) throw new Error("That thumbnail is over 30 MB. Use a smaller picture.");
  const bytes = Buffer.from(await res.arrayBuffer());
  const { default: sharp } = await import("sharp");
  const ext = FORMATS[(await sharp(bytes).metadata().catch(() => null))?.format ?? ""];
  if (!ext) throw new Error("The thumbnail should be a PNG, JPG, WebP or AVIF image.");
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "picture";
  let path = `/images/${base}.${ext}`;
  for (let n = 2; existsSync(publicFile(path)); n++) path = `/images/${base}-${n}.${ext}`;
  mkdirSync(publicFile("/images"), { recursive: true });
  writeFileSync(publicFile(path), bytes);
  return path;
}
