import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { publicFile, readData } from "./content";
import type { Project, SiteDetails } from "./types";

/**
 * Sends published content to GitHub after every change in the admin. Only the content is sent, never code,
 * and drafts stay on this computer, because the repository is public.
 * Signing in is handled by GitHub's own tool (gh), which keeps the key in the Windows credential store.
 */
export type PublishState = {
  step: "off" | "idle" | "waiting" | "uploading" | "building" | "live" | "failed";
  error?: string;
  /** Address of the live website. */
  site?: string;
  /** Page that shows what GitHub is doing. */
  details?: string;
  at?: number;
};

type Store = { state: PublishState; timer?: ReturnType<typeof setTimeout>; running: boolean; again: boolean; started: boolean };
const shared = globalThis as { portfolioPublish?: Store };
const store: Store = (shared.portfolioPublish ??= { state: { step: "idle" }, running: false, again: false, started: false });
const set = (state: PublishState) => { store.state = { site: store.state.site, ...state, at: Date.now() }; };

/** Calm time after the last change, so a series of quick edits goes up as one. */
const QUIET = 6000;

function tool(name: "git" | "gh") {
  const files = process.env.ProgramFiles ?? "";
  const folders = [...(process.env.PATH ?? "").split(delimiter), join(files, "Git", "cmd"), join(files, "GitHub CLI")];
  for (const dir of folders) for (const file of [`${name}.exe`, name]) if (dir && existsSync(join(dir, file))) return join(dir, file);
  throw new Error(name === "git" ? "Git isn’t installed." : "GitHub CLI isn’t installed.");
}

function run(name: "git" | "gh", args: string[], input?: string): Promise<string> {
  return new Promise((ok, no) => {
    const p = spawn(tool(name), args, { cwd: process.cwd(), windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never", GH_PROMPT_DISABLED: "1" } });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", no);
    p.on("close", (code) => (code === 0 ? ok(out.trim()) : no(new Error(err.trim() || out.trim() || `${name} stopped with ${code}`))));
    p.stdin.end(input);
  });
}
const git = (...args: string[]) => run("git", args);

async function remote() {
  if (!existsSync(join(process.cwd(), ".git"))) return null;
  const url = await git("remote", "get-url", "origin").catch(() => "");
  if (!url) return null;
  const [, owner, repo] = /github\.com[/:]([^/]+)\/(.+?)(?:\.git)?$/.exec(url) ?? [];
  if (!owner) return { slug: null, site: undefined };
  const host = `${owner.toLowerCase()}.github.io`;
  return { slug: `${owner}/${repo}`, site: repo.toLowerCase() === host ? `https://${host}/` : `https://${host}/${repo}/` };
}

/** Puts exactly the published content into the next commit. The files on this computer aren't touched. */
async function stage() {
  const published = readData<Project[]>("projects").filter((p) => p.published !== false);
  const site = readData<SiteDetails>("site");
  const list = await run("git", ["hash-object", "-w", "--stdin"], `${JSON.stringify(published, null, 2)}\n`);
  await git("update-index", "--add", "--cacheinfo", `100644,${list},src/data/projects.json`);
  await git("add", "--", "src/data/site.json", "src/data/categories.json");

  const wanted = new Set([site.avatar, site.hero_video, ...published.flatMap((p) => [p.thumbnail, p.video, p.preview])].filter((f): f is string => Boolean(f?.startsWith("/")) && existsSync(publicFile(f!))).map((f) => `public${f}`));
  const there = (await git("ls-files", "-z", "--", "public/images", "public/videos")).split("\0").filter((f) => f && !f.endsWith(".gitkeep"));
  const gone = there.filter((f) => !wanted.has(f));
  if (gone.length) await git("rm", "--cached", "--quiet", "--force", "--", ...gone);
  if (wanted.size) await git("add", "--", ...wanted);
}

function explain(e: unknown) {
  const text = e instanceof Error ? e.message : String(e);
  if (/could not resolve host|unable to access|timed out|connection|network/i.test(text) && !/403|401/.test(text)) return "No connection to GitHub. Your changes are saved here.";
  if (/authentication|401|403|could not read username|permission/i.test(text)) return "GitHub asks you to sign in again. Run this in a terminal: gh auth login";
  if (/non-fast-forward|fetch first|rejected/i.test(text)) return "The project was changed on GitHub’s website, so the two copies differ. Ask for help before continuing.";
  if (/exceeds.*(100|file size)|large files/i.test(text)) return "One video is over GitHub’s 100 MB limit. Replace it with a Drive or YouTube link.";
  return text.split("\n").pop()!.slice(0, 200);
}

async function follow(slug: string, commit: string) {
  type Run = { status: string; conclusion: string; url: string };
  const until = Date.now() + 15 * 60_000;
  while (Date.now() < until) {
    // A newer change is waiting: its upload replaces this one.
    if (store.again) return;
    const [found] = await run("gh", ["run", "list", "--repo", slug, "--workflow", "deploy.yml", "--commit", commit, "--limit", "1", "--json", "status,conclusion,url"]).then((t) => JSON.parse(t) as Run[], () => [] as Run[]);
    if (found?.status === "completed") {
      if (found.conclusion === "success") return set({ step: "live", details: found.url });
      // Cancelled means that a newer upload took over.
      return set({ step: "failed", details: found.url, error: "GitHub couldn’t build the website. The last version stays online." });
    }
    set({ step: "building", details: found?.url });
    await new Promise((r) => setTimeout(r, 5000));
  }
  set({ step: "failed", error: "GitHub is taking unusually long. Check its progress page." });
}

async function publish() {
  if (store.running) { store.again = true; return; }
  store.running = true;
  try {
    do {
      store.again = false;
      const target = await remote();
      if (!target) { store.state = { step: "off" }; break; }
      store.state.site = target.site;
      await stage();
      const changed = await git("diff", "--cached", "--quiet").then(() => false, () => true);
      if (changed) await git("commit", "--quiet", "-m", "Update portfolio");
      const ahead = await git("rev-list", "--count", "origin/main..HEAD").catch(() => "1");
      if (ahead === "0") { if (store.state.step === "waiting") set({ step: "idle" }); continue; }
      set({ step: "uploading" });
      await git("push", "--quiet", "origin", "HEAD:main");
      if (target.slug) await follow(target.slug, await git("rev-parse", "HEAD"));
      else set({ step: "live" });
    } while (store.again);
  } catch (e) {
    set({ step: "failed", error: explain(e) });
  }
  store.running = false;
}

/** Call after any change to the content. */
export function publishSoon() {
  if (store.state.step !== "off" && !store.running) set({ step: "waiting" });
  if (store.running) store.again = true;
  clearTimeout(store.timer);
  store.timer = setTimeout(() => void publish(), QUIET);
}

export function publishState(): PublishState {
  // After a restart, send whatever the last session didn't get to.
  if (!store.started) { store.started = true; void publish(); }
  return store.state;
}

export function publishNow() {
  clearTimeout(store.timer);
  void publish();
}
