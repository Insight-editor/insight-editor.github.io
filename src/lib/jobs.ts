import "server-only";
import { shrink } from "./convert";
import type { Project } from "./types";

export type NewJob = { path: string; title: string; category: string; format: "short" | "long"; published: boolean; music?: Project["music"] };
export type Job = NewJob & { id: string; state: "waiting" | "working" | "done" | "failed"; part: number; error?: string; before?: number; after?: number; project?: string };
type Finish = (job: Job, made: { video: string; thumbnail: string; seconds: number }) => Promise<string>;

// Kept outside the module, because editing a file while npm run dev is running loads modules again.
type Store = { list: Job[]; stop: Map<string, AbortController>; running: boolean };
const shared = globalThis as { portfolioJobs?: Store };
const store: Store = (shared.portfolioJobs ??= { list: [], stop: new Map(), running: false });

export const readJobs = () => store.list;

export function addJobs(jobs: NewJob[], finish: Finish) {
  store.list.push(...jobs.map((j): Job => ({ ...j, id: crypto.randomUUID(), state: "waiting", part: 0 })));
  void work(finish);
}

/** One video at a time, so the computer stays usable. */
async function work(finish: Finish) {
  if (store.running) return;
  store.running = true;
  for (let job; (job = store.list.find((j) => j.state === "waiting")); ) {
    const j = job;
    const stop = new AbortController();
    store.stop.set(j.id, stop);
    j.state = "working";
    try {
      const made = await shrink(j.path, stop.signal, (part) => { j.part = part; });
      j.project = await finish(j, made);
      Object.assign(j, { state: "done", part: 1, before: made.before, after: made.after });
    } catch (e) {
      Object.assign(j, { state: "failed", error: e instanceof Error ? e.message : "The video couldn’t be converted." });
    }
    store.stop.delete(j.id);
  }
  store.running = false;
}

/** Stops a video that is waiting or being made, or clears a finished one from the list. */
export function removeJob(id: string) {
  store.list = store.list.filter((j) => j.id !== id);
  store.stop.get(id)?.abort();
}
