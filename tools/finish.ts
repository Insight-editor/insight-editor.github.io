// Runs after "npm run build": leaves only what visitors need in the out folder.
import { existsSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { readData } from "../src/lib/content.ts";
import type { Project, SiteDetails } from "../src/lib/types.ts";

const out = join(process.cwd(), "out");

// The pages use the resized copies, so the full-size originals don't need to be uploaded.
for (const dir of ["images", "stills"]) rmSync(join(out, dir), { recursive: true, force: true });

// Videos of drafts, or of nothing at all, stay off the website.
const used = new Set([readData<SiteDetails>("site").hero_video, ...readData<Project[]>("projects").filter((p) => p.published !== false).flatMap((p) => [p.video, p.preview])]);
const videos = join(out, "videos");
if (existsSync(videos)) for (const f of readdirSync(videos)) if (!used.has(`/videos/${f}`)) rmSync(join(videos, f), { recursive: true });

// On Windows, Next.js writes its page-preload files into folders ("__next.a\b.txt") while browsers
// ask for "__next.a.b.txt". Linux, and so the GitHub build, already gets this right.
for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) {
  const at = f.parentPath.split(sep).findIndex((part) => part.startsWith("__next."));
  if (!f.isFile() || at < 0) continue;
  const folder = f.parentPath.split(sep).slice(0, at + 1).join(sep);
  renameSync(join(f.parentPath, f.name), `${folder}.${relative(folder, join(f.parentPath, f.name)).split(sep).join(".")}`);
}
for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) {
  if (f.isDirectory() && f.name.startsWith("__next.") && existsSync(join(f.parentPath, f.name))) rmSync(join(f.parentPath, f.name), { recursive: true });
}

// Tells GitHub Pages to serve folders that start with an underscore, such as _next.
writeFileSync(join(out, ".nojekyll"), "");

let bytes = 0;
for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) if (f.isFile()) bytes += statSync(join(f.parentPath, f.name)).size;
const mb = bytes / 1048576;
console.log(`The website is in the out folder: ${mb.toFixed(1)} MB.`);
if (mb > 900) console.warn("GitHub Pages allows 1 GB per site. Move some videos to YouTube.");
