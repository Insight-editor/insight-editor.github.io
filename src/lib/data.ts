import "server-only";
import { pictureKey, prepareContent, readData, readManifest } from "./content";
import type { Picture, Project, SiteDetails, Work } from "./types";

// While editing, pick up files dropped into public/ without a restart. For the
// published site, "npm run build" has already done this.
const manifest = async () => (process.env.NODE_ENV === "development" ? prepareContent() : readManifest());

const byOrder = (a: Project, b: Project) => (a.order ?? 1e6) - (b.order ?? 1e6);

export async function getAllProjects(): Promise<Work[]> {
  const pictures = await manifest();
  return readData<Project[]>("projects")
    .map((p) => ({ ...p, picture: pictures[pictureKey(p) ?? ""] ?? null }))
    .sort(byOrder);
}

export const getPublishedProjects = async () => (await getAllProjects()).filter((p) => p.published !== false);

export const getSiteDetails = async () => readData<SiteDetails>("site");

export async function getPicture(path: string): Promise<Picture | null> {
  return path ? ((await manifest())[path] ?? null) : null;
}
