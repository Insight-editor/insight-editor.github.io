import "server-only";
import { createHash } from "node:crypto";
import { clip } from "./convert";
import { publicFile } from "./content";
import { clippable, driveFile } from "./media";
import type { Project } from "./types";

type Store = { tried: Set<string>; line: Promise<unknown> };
const shared = globalThis as { portfolioPreviews?: Store };
const store: Store = (shared.portfolioPreviews ??= { tried: new Set(), line: Promise.resolve() });

function sourceOf(video: string) {
  const drive = driveFile(video);
  if (drive) return `https://drive.usercontent.google.com/download?id=${drive.id}&export=download&confirm=t${drive.key ? `&resourcekey=${encodeURIComponent(drive.key)}` : ""}`;
  return video.startsWith("/") ? publicFile(video) : video;
}

/** Makes the hover clips that are still missing, one at a time. A project without one simply shows its picture. */
export function fillPreviews(projects: Project[], done: (project: Project, path: string) => Promise<void>) {
  for (const p of projects) {
    const key = `${p.id} ${p.video}`;
    if (p.preview || !clippable(p.video) || store.tried.has(key)) continue;
    store.tried.add(key);
    store.line = store.line.then(async () => {
      const path = `/videos/${p.id}-preview-${createHash("sha1").update(p.video!).digest("hex").slice(0, 6)}.mp4`;
      try {
        await clip(sourceOf(p.video!), path);
        await done(p, path);
      } catch (e) {
        console.warn(`No hover clip for "${p.title}": ${(e as Error).message}`);
      }
    });
  }
}

/** Lets the next save try again, for example after a Drive file was shared. */
export const retryPreview = (p: Project) => store.tried.delete(`${p.id} ${p.video}`);
