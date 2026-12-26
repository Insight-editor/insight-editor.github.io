"use server";

import { existsSync, rmSync } from "node:fs";
import { publicFile, readData, writeData } from "@/lib/content";
import { hasConverter, look, peek, SITE_LIMIT, VIDEO, videosSize, type Folder } from "@/lib/convert";
import { recentVideos, takeVideo, type Download } from "@/lib/downloads";
import { checkLink, isYoutube, savePicture, type LinkCheck } from "@/lib/links";
import { orderId } from "@/lib/fiverr";
import { addJobs, readJobs, removeJob, type Job, type NewJob } from "@/lib/jobs";
import { requireLocal } from "@/lib/local-only";
import { DURATION, driveFile, driveUrl, formatDuration, playable, youtubeId, youtubeUrl } from "@/lib/media";
import { isTheme } from "@/lib/music";
import { readOrders, writeOrders } from "@/lib/orders";
import { fillPreviews, retryPreview } from "@/lib/previews";
import { publishNow, publishSoon, publishState, type PublishState } from "@/lib/publish";
import { categoryBySlug } from "@/lib/site";
import type { Order, Project, SiteDetails } from "@/lib/types";

export type Result = { ok: true; id?: string } | { ok: false; error: string };
export type ProjectInput = Omit<Project, "id" | "order">;

const text = (v: string | undefined, max: number) => (v ?? "").trim().slice(0, max);
const musicChoice = (v: unknown): Project["music"] => (v === "none" || isTheme(v) ? v : undefined);
const uploaded = (v: string | undefined, folder: "images" | "videos") => {
  if (v && (!new RegExp(`^/${folder}/[\\w.-]+$`).test(v) || !existsSync(publicFile(v)))) throw new Error("Unexpected file path.");
  return v || undefined;
};

/** Everything goes through here, one change at a time, so two quick clicks can't overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();
function change<T>(work: () => T | Promise<T>): Promise<T> {
  const run = queue.then(work);
  queue = run.catch(() => {});
  return run;
}

/** Writes the list back grouped by category, with order running 1, 2, 3… inside each one. */
function store(projects: Project[]) {
  const count: Record<string, number> = {};
  const groups = [...new Set(projects.map((p) => p.category))];
  const sorted = groups.flatMap((g) => projects.filter((p) => p.category === g).sort((a, b) => (a.order ?? 1e6) - (b.order ?? 1e6)));
  writeData("projects", sorted.map((p) => ({ ...p, order: (count[p.category] = (count[p.category] ?? 0) + 1) })));
  publishSoon();
  makePreviews();
}

function makePreviews() {
  fillPreviews(readData<Project[]>("projects"), (made, path, silent) => change(() => {
    const projects = readData<Project[]>("projects");
    // The project may have changed or gone while its clip was being made.
    if (projects.some((p) => p.id === made.id && p.video === made.video)) {
      store(projects.map((p) => (p.id === made.id ? { ...p, preview: path, silent: silent || undefined } : p)));
      dropFiles([made.preview]);
    }
    else dropFiles([path]);
  }));
}

/** Deletes an uploaded file once no project or setting uses it. */
function dropFiles(paths: (string | undefined)[]) {
  const site = readData<SiteDetails>("site");
  const used = new Set([site.avatar, site.hero_video, ...[...readData<Project[]>("projects"), ...readOrders()].flatMap((p) => [p.thumbnail, p.video, (p as Project).preview])]);
  for (const p of paths) if (p && /^\/(images|videos)\/[\w.-]+$/.test(p) && !used.has(p)) rmSync(publicFile(p), { force: true });
}

function newId(title: string, projects: Project[]) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "project";
  let id = base;
  for (let n = 2; projects.some((p) => p.id === id); n++) id = `${base}-${n}`;
  return id;
}

function save(id: string | null, input: ProjectInput): Result {
  const title = text(input.title, 120);
  if (!title) return { ok: false, error: "Add a title first." };
  const category = categoryBySlug(input.category);
  if (!category) return { ok: false, error: "Choose a category." };

  const isImage = category.layout === "gallery";
  const given = isImage ? "" : text(input.video, 500);
  const video = given.startsWith("/") ? uploaded(given, "videos") : given || undefined;
  const youtube = isImage ? undefined : text(input.youtube, 500) || undefined;
  const thumbnail = uploaded(input.thumbnail, "images");
  const duration = isImage ? undefined : text(input.duration, 9) || undefined;
  if (video && !playable(video)) return { ok: false, error: "That video link can’t be played here. Use YouTube, Vimeo, Streamable, Google Drive or a direct .mp4 link." };
  if (youtube && !youtubeId(youtube)) return { ok: false, error: "That doesn’t look like a YouTube video link." };
  if (duration && !DURATION.test(duration)) return { ok: false, error: "Write the duration as minutes:seconds, for example 12:30." };

  const published = input.published !== false;
  if (published) {
    if (isImage && !thumbnail) return { ok: false, error: "Upload the thumbnail image before publishing." };
    if (!isImage && !video && !youtube) return { ok: false, error: "Add a video file or a video link before publishing." };
    if (!isImage && !thumbnail && !youtubeId(video) && !youtubeId(youtube)) return { ok: false, error: "Add a poster image before publishing." };
  }

  const projects = readData<Project[]>("projects");
  const before = id ? projects.find((p) => p.id === id) : undefined;
  if (id && !before) return { ok: false, error: "This project no longer exists." };

  const row: Project = {
    id: before?.id ?? newId(title, projects),
    title,
    category: category.slug,
    format: category.layout === "trailer" ? (input.format ?? "short") : undefined,
    thumbnail,
    video,
    preview: before?.video === video ? before?.preview : undefined,
    silent: before?.video === video ? before?.silent : undefined,
    music: musicChoice(input.music),
    youtube,
    description: text(input.description, 1000) || undefined,
    client: text(input.client, 80) || undefined,
    type: text(input.type, 60) || undefined,
    duration,
    date: input.date || undefined,
    featured: Boolean(input.featured),
    published,
    // New work, and work moved to another category, goes to the front.
    order: before?.category === category.slug ? before.order : 0,
  };
  retryPreview(row);
  store([row, ...projects.filter((p) => p.id !== row.id)]);
  dropFiles([before?.thumbnail, before?.video, before?.preview]);
  return { ok: true, id: row.id };
}

/** Why visitors couldn't play this Google Drive or YouTube video, if they couldn't. */
async function driveProblem(p: { video?: string; category: string; published?: boolean }) {
  if (p.published === false || !(driveFile(p.video) || youtubeId(p.video)) || categoryBySlug(p.category)?.layout === "gallery") return null;
  const check = await checkLink(p.video!);
  if (check.ok) return check.kind === "video" ? null : `“${check.name}” is an image. Choose the Thumbnails category, or use a video link.`;
  // Without internet, saving still works.
  return check.certain ? check.error : null;
}

export async function saveProject(id: string | null, input: ProjectInput): Promise<Result> {
  await requireLocal();
  const problem = await driveProblem(input);
  return problem ? { ok: false, error: problem } : change(() => save(id, input));
}

export async function setPublished(id: string, published: boolean): Promise<Result> {
  await requireLocal();
  const problem = published && (await driveProblem({ ...(readData<Project[]>("projects").find((p) => p.id === id) ?? { category: "" }), published }));
  if (problem) return { ok: false, error: problem };
  return change(() => {
    const project = readData<Project[]>("projects").find((p) => p.id === id);
    // Publishing from the list follows the same rules as the form.
    return project ? save(id, { ...project, published }) : { ok: false, error: "This project no longer exists." };
  });
}

export async function deleteProject(id: string): Promise<Result> {
  await requireLocal();
  return change(() => {
    const projects = readData<Project[]>("projects");
    const gone = projects.find((p) => p.id === id);
    store(projects.filter((p) => p.id !== id));
    dropFiles([gone?.thumbnail, gone?.video, gone?.preview]);
    return { ok: true };
  });
}

export async function reorderProjects(ids: string[]): Promise<Result> {
  await requireLocal();
  return change(() => {
    const at = new Map(ids.map((id, i) => [id, i + 1]));
    store(readData<Project[]>("projects").map((p) => (at.has(p.id) ? { ...p, order: at.get(p.id) } : p)));
    return { ok: true };
  });
}

/** Removes a file that was uploaded but never saved to a project. */
export async function discardFile(path: string) {
  await requireLocal();
  await change(() => dropFiles([path]));
}

export async function inspectLink(url: string): Promise<LinkCheck> {
  await requireLocal();
  return checkLink(url);
}

export type ImportInput = {
  title: string; category: string; format: "short" | "long"; description: string; duration: string; date: string; featured: boolean;
  /** A Drive link, another video link, or "/videos/file.mp4". For thumbnails, the Drive link of the image. */
  source: string;
  /** "/images/file.jpg", or empty. */
  thumbnail: string;
  thumbnailUrl: string;
  /** "" leaves it to the site. */
  music: NonNullable<Project["music"]> | "";
};

/** Checks the link and copies the picture it needs. The video itself stays where it is. */
async function gather(input: ImportInput, published: boolean) {
  const isImage = categoryBySlug(input.category)?.layout === "gallery";
  const drive = driveFile(input.source);
  const youtube = isYoutube(input.source);
  if (drive || youtube) {
    const check = await checkLink(input.source);
    if (!check.ok && (published || check.certain)) throw new Error(check.error);
    if (check.ok && check.kind !== (isImage ? "image" : "video")) throw new Error(isImage ? `“${check.name}” is a video. Choose a video category for it.` : `“${check.name}” is an image. Choose the Thumbnails category for it.`);
  }
  let thumbnail = input.thumbnail;
  let fetched = "";
  if (!thumbnail) {
    const from = input.thumbnailUrl.trim() || (drive || (isImage && input.source) ? input.source : "");
    if (from) {
      try {
        thumbnail = fetched = await savePicture(from, input.title);
      } catch (e) {
        if (input.thumbnailUrl.trim() || isImage) throw e;
        if (published) throw new Error("Google Drive has no preview picture for this video yet. Add a thumbnail, or try again once Drive has processed it.");
      }
    }
  }
  return { thumbnail, fetched, video: isImage ? "" : drive ? driveUrl(drive, "view") : (youtubeUrl(input.source) ?? input.source) };
}

const failed = (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Something went wrong. Try again." });

/** Adds a project from a Google Drive or YouTube link. */
export async function importProject(input: ImportInput, published: boolean): Promise<Result> {
  await requireLocal();
  if (!text(input.title, 120)) return { ok: false, error: "Add a title first." };
  if (!driveFile(input.source) && !youtubeId(input.source)) return { ok: false, error: "Paste a Google Drive or YouTube link first." };
  try {
    const { fetched, ...media } = await gather(input, published);
    return await change(() => {
      const res = save(null, { ...input, ...media, music: input.music || undefined, published });
      if (!res.ok) dropFiles([fetched]);
      return res;
    });
  } catch (e) {
    return failed(e);
  }
}

/** Opens a folder on this computer for the import page. */
export async function openFolder(path: string): Promise<{ ok: true; folder: Folder } | { ok: false; error: string }> {
  await requireLocal();
  try {
    return { ok: true, folder: look(path.trim().replace(/^"|"$/g, "")) };
  } catch (e) {
    return failed(e);
  }
}

export async function peekVideo(path: string): Promise<{ seconds: number; still: string } | null> {
  await requireLocal();
  return peek(path).catch(() => null);
}

export type Progress = { jobs: Job[]; used: number; limit: number; converter: boolean };

export async function importProgress(): Promise<Progress> {
  await requireLocal();
  return { jobs: readJobs(), used: videosSize(), limit: SITE_LIMIT, converter: hasConverter() };
}

/** Queues videos from this computer. Each becomes a project as soon as its smaller copy is ready. */
export async function importVideos(videos: NewJob[]): Promise<Result> {
  await requireLocal();
  if (!hasConverter()) return { ok: false, error: "FFmpeg isn’t installed. Run: winget install Gyan.FFmpeg" };
  for (const v of videos) {
    const category = categoryBySlug(v.category);
    if (!text(v.title, 120)) return { ok: false, error: "Every video needs a title." };
    if (!category || category.layout === "gallery") return { ok: false, error: `Choose a video category for “${v.title}”.` };
    if (!VIDEO.test(v.path) || !existsSync(v.path)) return { ok: false, error: `“${v.title}” is no longer in that folder.` };
  }
  addJobs(videos.map(({ path, title, category, format, published, music }) => ({ path, title: text(title, 120), category, format, published, music: musicChoice(music) })), (job, made) => change(() => {
    // Cancelled in the last moment.
    const res = readJobs().includes(job) ? save(null, { title: job.title, category: job.category, format: job.format, published: job.published, music: job.music, video: made.video, thumbnail: made.thumbnail, duration: formatDuration(made.seconds) }) : { ok: false as const, error: "Cancelled." };
    if (res.ok) return res.id!;
    dropFiles([made.video, made.thumbnail]);
    throw new Error(res.error);
  }));
  return { ok: true };
}

export async function getPublishState(): Promise<PublishState> {
  await requireLocal();
  makePreviews();
  return publishState();
}

export async function retryPublish() {
  await requireLocal();
  publishNow();
}

export async function dismissImport(id: string) {
  await requireLocal();
  removeJob(id);
}

export async function listDownloads(): Promise<Download[]> {
  await requireLocal();
  return recentVideos();
}

export async function importDownload(name: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  await requireLocal();
  try {
    return { ok: true, path: takeVideo(name) };
  } catch (e) {
    return failed(e);
  }
}

export type OrderInput = ImportInput & { id: string; client: string; showClient: boolean; permission: boolean };

/** Registers or updates one Fiverr order. publish also puts it on the website; an order that is already there is updated. */
export async function saveOrder(before: string | null, input: OrderInput, publish: boolean): Promise<Result> {
  await requireLocal();
  const id = orderId(input.id);
  if (!id) return { ok: false, error: "Paste the order link or number, for example FO4235C8CE686." };
  if (!text(input.title, 120)) return { ok: false, error: "Add a title first." };
  if (publish && !input.permission) return { ok: false, error: "Confirm that the client agreed to show this work." };
  const hasImage = categoryBySlug(input.category)?.layout === "gallery" && (input.thumbnail || input.thumbnailUrl);
  if (publish && !input.source && !hasImage) return { ok: false, error: "Add the final video or image first." };
  try {
    const { fetched, ...media } = await gather(input, publish);
    return await change(() => {
      const undo = (error: string): Result => { dropFiles([fetched]); return { ok: false, error }; };
      const orders = readOrders();
      if (orders.some((o) => o.id === id && o.id !== before)) return undo(`Order ${id} is already registered.`);
      const old = orders.find((o) => o.id === before);
      const project = readData<Project[]>("projects").find((p) => p.id === old?.project);
      const client = text(input.client, 80) || undefined;
      let made = project?.id;
      if (publish || project) {
        const res = save(project?.id ?? null, {
          type: project?.type, youtube: project?.youtube, title: input.title, category: input.category, format: input.format, description: input.description,
          duration: input.duration, date: input.date, featured: input.featured, music: input.music || undefined, ...media, client: input.showClient ? client : undefined, published: publish,
        });
        if (!res.ok) return undo(res.error);
        made = res.id;
      }
      const order: Order = {
        id, client, showClient: input.showClient, permission: input.permission, title: text(input.title, 120), category: input.category, format: input.format,
        description: text(input.description, 1000) || undefined, video: media.video || (input.source && !media.thumbnail ? input.source : undefined), thumbnail: media.thumbnail || undefined,
        duration: text(input.duration, 9) || undefined, date: input.date || undefined, featured: input.featured, music: musicChoice(input.music), project: made, added: old?.added ?? new Date().toISOString().slice(0, 10),
      };
      writeOrders(old ? orders.map((o) => (o === old ? order : o)) : [order, ...orders]);
      dropFiles([old?.video, old?.thumbnail]);
      return { ok: true, id: made };
    });
  } catch (e) {
    return failed(e);
  }
}

/** Forgets the order. A project already made from it stays on the website. */
export async function deleteOrder(id: string): Promise<Result> {
  await requireLocal();
  return change(() => {
    const gone = readOrders().find((o) => o.id === id);
    writeOrders(readOrders().filter((o) => o.id !== id));
    dropFiles([gone?.video, gone?.thumbnail]);
    return { ok: true };
  });
}

export async function saveSettings(input: SiteDetails): Promise<Result> {
  await requireLocal();
  const links: Record<string, [string, RegExp]> = {
    Fiverr: [input.fiverr_url, /(^|\.)fiverr\.com$/],
    YouTube: [input.youtube_url, /(^|\.)(youtube\.com|youtu\.be)$/],
    Discord: [input.discord_url, /(^|\.)(discord\.gg|discord\.com)$/],
    X: [input.x_url, /(^|\.)(x\.com|twitter\.com)$/],
    Instagram: [input.instagram_url, /(^|\.)instagram\.com$/],
  };
  for (const [name, [value, host]] of Object.entries(links)) {
    if (!value.trim()) continue;
    const url = URL.canParse(value.trim()) ? new URL(value.trim()) : null;
    if (url?.protocol !== "https:" || !host.test(url.hostname)) return { ok: false, error: `The ${name} link should start with https:// and point to ${name}.` };
  }
  const row: SiteDetails = {
    display_name: text(input.display_name, 60),
    headline: text(input.headline, 120),
    bio: text(input.bio, 2000),
    approach: text(input.approach, 600),
    avatar: uploaded(input.avatar, "images") ?? "",
    hero_video: uploaded(input.hero_video, "videos") ?? "",
    email: text(input.email, 120),
    web3forms_key: text(input.web3forms_key, 60),
    fiverr_url: text(input.fiverr_url, 300),
    youtube_url: text(input.youtube_url, 300),
    discord_url: text(input.discord_url, 300),
    x_url: text(input.x_url, 300),
    instagram_url: text(input.instagram_url, 300),
  };
  for (const [key, label] of [["display_name", "name"], ["headline", "headline"], ["bio", "About me text"], ["fiverr_url", "Fiverr link"]] as const) {
    if (!row[key]) return { ok: false, error: `The ${label} can’t be empty.` };
  }
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) return { ok: false, error: "That email address doesn’t look right." };
  if (row.web3forms_key && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.web3forms_key)) return { ok: false, error: "The Web3Forms key should look like 1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d5e6f." };
  return change(() => {
    const before = readData<SiteDetails>("site");
    writeData("site", row);
    publishSoon();
    dropFiles([before.avatar, before.hero_video]);
    return { ok: true };
  });
}
