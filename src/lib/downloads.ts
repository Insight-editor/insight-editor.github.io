import "server-only";
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { publicFile } from "./content";
import { MAX_BYTES } from "./upload-rules";

export type Download = { name: string; size: number; at: number; /** Why it can't be used, if it can't. */ problem?: string };

const folder = join(homedir(), "Downloads");
const TWO_WEEKS = 14 * 86_400_000;

/** The newest videos in the Downloads folder. Only names, sizes and dates are read. */
export function recentVideos(): Download[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((f) => f.isFile() && /\.(mp4|webm|mov|mkv|m4v|avi)$/i.test(f.name))
    .flatMap((f) => { try { const s = statSync(join(folder, f.name)); return [{ name: f.name, size: s.size, at: s.mtimeMs }]; } catch { return []; } })
    .filter((f) => Date.now() - f.at < TWO_WEEKS)
    .sort((a, b) => b.at - a.at)
    .slice(0, 5)
    .map((f) => ({ ...f, problem: !/\.(mp4|webm)$/i.test(f.name) ? "Browsers can’t play this type. Export it as MP4." : f.size > MAX_BYTES ? "Over GitHub’s 100 MB limit. Put it on Drive or YouTube and paste the link." : undefined }));
}

/** Copies one of those videos into public/videos and leaves the download where it is. */
export function takeVideo(name: string): string {
  const found = recentVideos().find((f) => f.name === name);
  if (!found) throw new Error("That file is no longer in your Downloads folder.");
  if (found.problem) throw new Error(found.problem);
  const ext = name.split(".").pop()!.toLowerCase();
  const base = name.replace(/\.[^.]*$/, "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "video";
  let path = `/videos/${base}.${ext}`;
  for (let n = 2; existsSync(publicFile(path)); n++) path = `/videos/${base}-${n}.${ext}`;
  mkdirSync(publicFile("/videos"), { recursive: true });
  copyFileSync(join(folder, name), `${publicFile(path)}.tmp`);
  renameSync(`${publicFile(path)}.tmp`, publicFile(path));
  return path;
}
