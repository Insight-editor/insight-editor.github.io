// Reads and checks the content files, and prepares images. Runs on your computer and in the
// GitHub build, never in a visitor's browser. Plain Node code: tools/*.ts import it directly.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DURATION, playable, youtubeId } from "./media.ts";
import { isTheme, THEMES } from "./music.ts";
import type { Category, Picture, Project, SiteDetails } from "./types.ts";

const root = process.cwd();
const dataFile = (name: string) => join(root, "src", "data", `${name}.json`);
const manifestFile = join(root, ".generated", "media.json");
const optimizedDir = join(root, "public", "optimized");

/** Every width that src/lib/image-loader.ts may ask for. Keep in step with next.config.ts. */
const WIDTHS = [320, 640, 960, 1440, 1920];

export type Manifest = Record<string, Picture>;

export function readData<T>(name: "projects" | "categories" | "site"): T {
  const text = readFileSync(dataFile(name), "utf8").replace(/^\uFEFF/, "");
  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`src/data/${name}.json isn't valid JSON. Look for a missing or extra comma or quote. (${(e as Error).message})`);
  }
}

export function writeData(name: "projects" | "site", value: unknown) {
  const temp = `${dataFile(name)}.tmp`;
  writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temp, dataFile(name));
}

export const readManifest = (): Manifest => (existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : {});
export const publicFile = (path: string) => join(root, "public", ...path.split("/").filter(Boolean));

/** Looks up files with exact upper and lower case: GitHub is strict about it, Windows is not. */
function existsExactly(path: string) {
  let dir = join(root, "public");
  for (const part of path.split("/").filter(Boolean)) {
    if (part === ".." || !existsSync(dir) || !readdirSync(dir).includes(part)) return false;
    dir = join(dir, part);
  }
  return true;
}

/** Plain-language problems in the content files; an empty list means all good. */
export function findProblems(projects: Project[], categories: Category[], site: SiteDetails): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  if (!Array.isArray(projects)) return ["src/data/projects.json should be a list: [ { … }, { … } ]"];
  projects.forEach((p, i) => {
    const say = (m: string) => out.push(`Project ${i + 1} (${p.title || p.id || "untitled"}): ${m}`);
    const category = categories.find((c) => c.slug === p.category);
    if (!p.id || !/^[a-z0-9-]+$/.test(p.id)) say(`"id" is missing or has characters other than a-z, 0-9 and dashes.`);
    else if (ids.has(p.id)) say(`the id "${p.id}" is used twice.`);
    ids.add(p.id);
    if (!p.title?.trim()) say(`"title" is missing.`);
    if (!category) say(`"category" must be one of: ${categories.map((c) => c.slug).join(", ")}.`);
    if (p.format && p.format !== "short" && p.format !== "long") say(`"format" must be "short" or "long".`);
    if (p.duration && !DURATION.test(p.duration)) say(`"duration" should look like "12:30".`);
    if (p.date && (!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || Number.isNaN(Date.parse(p.date)))) say(`"date" should look like "2026-01-31".`);
    if (p.thumbnail && !p.thumbnail.startsWith("/images/")) say(`"thumbnail" should start with /images/.`);
    else if (p.thumbnail && !existsExactly(p.thumbnail)) say(`public${p.thumbnail} doesn't exist. Check the spelling, including capital letters.`);
    if (p.video && !playable(p.video)) say(`"video" must be /videos/name.mp4 or a YouTube, Vimeo, Streamable, Google Drive or .mp4 link.`);
    else if (p.video?.startsWith("/") && !existsExactly(p.video)) say(`public${p.video} doesn't exist. Check the spelling, including capital letters.`);
    if (p.preview && !existsExactly(p.preview)) say(`public${p.preview} doesn't exist. Remove "preview" and the admin makes a new one.`);
    if (p.music && p.music !== "none" && !isTheme(p.music)) say(`"music" must be "none" or one of: ${THEMES.map((t) => t.id).join(", ")}.`);
    if (p.youtube && !youtubeId(p.youtube)) say(`"youtube" isn't a YouTube video link.`);
    if (p.published === false || !category) return;
    if (category.layout === "gallery") {
      if (!p.thumbnail) say(`"thumbnail" is missing.`);
    } else {
      if (!p.video && !p.youtube) say(`"video" is missing.`);
      if (!p.thumbnail && !youtubeId(p.video) && !youtubeId(p.youtube)) say(`"thumbnail" is missing. Only YouTube videos can go without one.`);
    }
  });
  for (const key of ["avatar", "hero_video"] as const) {
    if (site[key] && !existsExactly(site[key])) out.push(`Site details: public${site[key]} doesn't exist.`);
  }
  return out;
}

const seen = new Map<string, { stamp: string; picture: Picture }>();

/** Makes resized WebP copies of one image. Skips the work when the same picture was done before. */
async function optimize(bytes: Buffer): Promise<Picture> {
  const { default: sharp } = await import("sharp");
  const id = createHash("sha1").update(bytes).update(WIDTHS.join()).digest("hex").slice(0, 14);
  const image = sharp(bytes).rotate();
  const meta = await sharp(bytes).metadata();
  const turned = (meta.orientation ?? 1) >= 5;
  const width = (turned ? meta.height : meta.width) ?? 1280;
  const height = (turned ? meta.width : meta.height) ?? 720;
  mkdirSync(optimizedDir, { recursive: true });
  await Promise.all(WIDTHS.map(async (w) => {
    const file = join(optimizedDir, `${id}-${w}.webp`);
    if (existsSync(file)) return;
    await image.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: w === 1920 ? 90 : 80 }).toFile(`${file}.tmp`);
    renameSync(`${file}.tmp`, file);
  }));
  const tiny = await image.clone().resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  return { src: `/optimized/${id}`, width, height, blur: `data:image/webp;base64,${tiny.toString("base64")}` };
}

async function localPicture(path: string) {
  const file = publicFile(path);
  const s = statSync(file);
  const stamp = `${s.size}:${s.mtimeMs}`;
  const known = seen.get(path);
  if (known?.stamp === stamp) return known.picture;
  const picture = await optimize(readFileSync(file)).catch((e) => { throw new Error(`public${path} can't be read as an image. (${e.message})`); });
  seen.set(path, { stamp, picture });
  return picture;
}

/** YouTube's own thumbnail, copied at build time so visitors' browsers don't have to ask YouTube for it. */
async function youtubePicture(id: string): Promise<Picture> {
  const key = `youtube:${id}`;
  const known = seen.get(key)?.picture ?? readManifest()[key];
  if (known && existsSync(publicFile(`${known.src}-1920.webp`))) return known;
  for (const size of ["maxresdefault", "hqdefault"]) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const picture = await optimize(Buffer.from(await res.arrayBuffer()));
      seen.set(key, { stamp: "", picture });
      return picture;
    } catch {
      // Try the next size, then fall back to linking it.
    }
  }
  console.warn(`Couldn't copy the thumbnail of YouTube video ${id}; linking to it instead.`);
  return { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, width: 480, height: 360 };
}

export const pictureKey = (p: Project) => p.thumbnail || (youtubeId(p.video) ? `youtube:${youtubeId(p.video)}` : youtubeId(p.youtube) ? `youtube:${youtubeId(p.youtube)}` : null);

let running: Promise<Manifest> = Promise.resolve({});

/** Checks all content, then makes sure every image it uses has its resized copies. */
export function prepareContent(): Promise<Manifest> {
  running = running.catch(() => ({})).then(async () => {
    const projects = readData<Project[]>("projects");
    const categories = readData<Category[]>("categories");
    const site = readData<SiteDetails>("site");
    const problems = findProblems(projects, categories, site);
    if (problems.length) throw new Error(`Fix these in src/data first:\n  - ${problems.join("\n  - ")}`);

    const stills = readdirSync(publicFile("/stills")).filter((f) => f.endsWith(".jpg")).map((f) => `/stills/${f}`);
    const keys = new Set([...stills, site.avatar, ...projects.map(pictureKey)].filter((k): k is string => Boolean(k)));
    const manifest: Manifest = {};
    for (const key of keys) manifest[key] = await (key.startsWith("youtube:") ? youtubePicture(key.slice(8)) : localPicture(key));

    const text = JSON.stringify(manifest, null, 1);
    if (!existsSync(manifestFile) || readFileSync(manifestFile, "utf8") !== text) {
      mkdirSync(join(root, ".generated"), { recursive: true });
      writeFileSync(manifestFile, text);
    }
    return manifest;
  });
  return running;
}

/** Deletes resized copies that no picture uses any more. */
export function pruneOptimized(manifest: Manifest) {
  const keep = new Set(Object.values(manifest).map((p) => p.src.split("/").pop()));
  if (!existsSync(optimizedDir)) return;
  for (const f of readdirSync(optimizedDir)) if (!keep.has(f.replace(/-\d+\.webp$/, ""))) rmSync(join(optimizedDir, f));
}
