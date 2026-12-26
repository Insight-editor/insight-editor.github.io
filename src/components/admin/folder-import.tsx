"use client";

import { ArrowUp, Check, Film, Folder as FolderIcon, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { dismissImport, importProgress, importVideos, openFolder, peekVideo, type Progress } from "@/app/admin/actions";
import type { Folder } from "@/lib/convert";
import type { NewJob } from "@/lib/jobs";
import { formatDuration } from "@/lib/media";
import { THEMES } from "@/lib/music";
import { CATEGORIES, categoryBySlug } from "@/lib/site";
import { titleFrom } from "./import-fields";

type Video = Folder["videos"][number];
type Choice = Omit<NewJob, "published">;
const VIDEO_CATEGORIES = CATEGORIES.filter((c) => c.layout !== "gallery");
const LAST = "import-folder";
const size = (bytes: number) => (bytes >= 1073741824 ? `${(bytes / 1073741824).toFixed(1)} GB` : `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB`);

export function FolderImport({ initial }: { initial: Progress }) {
  const [progress, setProgress] = useState(initial);
  const [folder, setFolder] = useState<Folder | null>(null);
  const [address, setAddress] = useState("");
  const [chosen, setChosen] = useState<Record<string, Choice>>({});
  const [publish, setPublish] = useState(true);
  const [error, setError] = useState("");
  const [opening, open] = useTransition();
  const [sending, send] = useTransition();
  const picks = Object.values(chosen);

  const go = (path: string) => open(async () => {
    const res = await openFolder(path).catch(() => ({ ok: false as const, error: "Couldn’t open the folder. Check that npm run dev is still running." }));
    if (!res.ok) return setError(res.error);
    setError("");
    setFolder(res.folder);
    setAddress(res.folder.path);
    localStorage.setItem(LAST, res.folder.path);
  });
  useEffect(() => {
    open(async () => {
      const last = localStorage.getItem(LAST) ?? "";
      const res = await openFolder(last).catch(() => null);
      const shown = res?.ok ? res : await openFolder("").catch(() => null);
      if (shown?.ok) { setFolder(shown.folder); setAddress(shown.folder.path); }
    });
  }, []);

  const active = progress.jobs.some((j) => j.state === "waiting" || j.state === "working");
  const refresh = () => importProgress().then(setProgress, () => {});
  useEffect(() => {
    if (!active) return;
    const t = setInterval(refresh, 1000);
    return () => clearInterval(t);
  }, [active]);

  const toggle = (v: Video) => setChosen((prev) => {
    const { [v.path]: had, ...rest } = prev;
    if (had) return rest;
    const before = Object.values(prev).at(-1);
    return { ...prev, [v.path]: { path: v.path, title: titleFrom(v.name), category: before?.category ?? VIDEO_CATEGORIES[0].slug, format: before?.format ?? "short" } };
  });
  const edit = (path: string, patch: Partial<Choice>) => setChosen((prev) => ({ ...prev, [path]: { ...prev[path], ...patch } }));
  const submit = () => send(async () => {
    const res = await importVideos(picks.map((p) => ({ ...p, published: publish }))).catch(() => ({ ok: false as const, error: "Couldn’t start. Check that npm run dev is still running." }));
    if (!res.ok) return setError(res.error);
    setError("");
    setChosen({});
    await refresh();
    window.scrollTo({ top: 0 });
  });

  return (
    <>
      <p className="max-w-[62ch] text-muted">Pick videos from this computer. Each gets a smaller 1080p copy and a poster, and appears on the website. Your originals stay as they are.</p>
      <div className="mt-6 max-w-md">
        <div className="flex justify-between text-sm"><span>Space for videos on GitHub</span><span className="text-muted">{size(progress.used)} of {size(progress.limit)}</span></div>
        <div className="mt-2 h-1.5 bg-white/8"><div className="h-full bg-white" style={{ width: `${Math.min(100, (progress.used / progress.limit) * 100)}%` }} /></div>
        <p className="hint">Videos over about 5 minutes don’t fit. Import those with a Google Drive or YouTube link, which doesn’t use this space.</p>
      </div>
      {!progress.converter && <p role="alert" className="mt-6 border border-red/60 bg-red/10 px-4 py-3 text-sm">FFmpeg makes the smaller copies and isn’t installed. Run this in a terminal, then reload: winget install Gyan.FFmpeg</p>}

      {progress.jobs.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-medium">Imports</h2>
          <ul className="mt-3 border-t border-line-strong" aria-live="polite">
            {progress.jobs.map((j) => (
              <li key={j.id} className="flex items-center gap-4 border-b border-line-strong py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{j.title}</p>
                  {j.state === "failed" ? <p className="text-sm text-[#ff8a80]">{j.error}</p>
                    : j.state === "done" ? <p className="flex items-center gap-1.5 text-sm text-muted"><Check size={14} />{j.published ? `In ${categoryBySlug(j.category)?.short}` : "Saved as draft"}, {size(j.before!)} became {size(j.after!)}</p>
                    : <p className="text-sm text-muted">{j.state === "waiting" ? "Waiting" : `Making a smaller copy, ${Math.round(j.part * 100)}%`}</p>}
                  {j.state === "working" && <div className="mt-2 h-1 bg-white/12"><div className="h-full origin-left bg-white transition-transform duration-700" style={{ transform: `scaleX(${j.part})` }} /></div>}
                </div>
                {j.state === "done" && <Link href={`/admin/projects/${j.project}`} className="link text-sm">Edit</Link>}
                <button type="button" aria-label={`${j.state === "done" || j.state === "failed" ? "Clear" : "Cancel"} ${j.title}`} className="grid size-10 place-items-center text-muted hover:bg-white/8 hover:text-white" onClick={() => dismissImport(j.id).then(refresh)}><X size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); go(address); }}>
          <button type="button" className="btn btn-line !min-h-11 !px-3 disabled:opacity-40" aria-label="Up one folder" disabled={!folder || folder.up === null || opening} onClick={() => go(folder!.up!)}><ArrowUp size={17} /></button>
          <input aria-label="Folder" className="field min-w-0 flex-1 basis-60" placeholder="Paste a folder address, or choose one below" value={address} onChange={(e) => setAddress(e.target.value)} />
          <button className="btn btn-line !min-h-11" disabled={opening}>Open folder</button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-[#ff8a80]">{error}</p>}
        {folder && (
          <div className={`transition-opacity duration-200 ${opening ? "opacity-50" : ""}`}>
            {folder.folders.length > 0 && (
              <ul className="mt-5 grid max-h-72 grid-cols-[minmax(0,1fr)] gap-x-6 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {folder.folders.map((f) => <li key={f.path}><button type="button" onClick={() => go(f.path)} className="flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-left text-[0.9375rem] hover:bg-white/8"><FolderIcon size={17} className="shrink-0 text-muted" /><span className="truncate">{f.name}</span></button></li>)}
              </ul>
            )}
            {folder.videos.length > 0 ? (
              <ul className="mt-6 border-t border-line-strong">
                {folder.videos.map((v) => <Row key={v.path} video={v} choice={chosen[v.path]} onToggle={() => toggle(v)} onEdit={(patch) => edit(v.path, patch)} />)}
              </ul>
            ) : folder.path && <p className="mt-6 text-muted">No videos in this folder.</p>}
          </div>
        )}
      </section>

      {picks.length > 0 && (
        <div className="sticky bottom-0 z-10 mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line-strong bg-ink py-4">
          <div className="flex gap-2">
            {[true, false].map((p) => <label key={String(p)} className={`chip ${publish === p ? "is-on" : ""}`}><input type="radio" name="folder-status" className="sr-only" checked={publish === p} onChange={() => setPublish(p)} />{p ? "Published" : "Draft"}</label>)}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sm text-muted">Only publish work your client agreed to show.</span>
            <button type="button" className="btn btn-solid disabled:opacity-50" disabled={sending || !progress.converter} onClick={submit}>{sending ? "Starting…" : `Import ${picks.length} ${picks.length === 1 ? "video" : "videos"}`}</button>
          </div>
        </div>
      )}
    </>
  );
}

// Stills are read one after another, so a folder with a hundred videos doesn't start a hundred readers.
let line: Promise<unknown> = Promise.resolve();

function Row({ video, choice, onToggle, onEdit }: { video: Video; choice?: Choice; onToggle: () => void; onEdit: (patch: Partial<Choice>) => void }) {
  const [info, setInfo] = useState<{ seconds: number; still: string } | null>(null);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    let gone = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      line = line.then(async () => { if (!gone) { const found = await peekVideo(video.path).catch(() => null); if (!gone) setInfo(found); } });
    });
    io.observe(ref.current!);
    return () => { gone = true; io.disconnect(); };
  }, [video.path]);
  return (
    <li ref={ref} className="border-b border-line-strong py-3">
      <label className="flex cursor-pointer items-center gap-4">
        <input type="checkbox" className="size-4 shrink-0 accent-white" checked={Boolean(choice)} onChange={onToggle} aria-label={`Choose ${video.name}`} />
        <span className="grid aspect-video w-28 shrink-0 place-items-center overflow-hidden rounded-sm bg-panel text-[#5a5a5a]">{info?.still ? <img src={info.still} alt="" className="h-full w-full object-contain" /> : <Film size={18} />}</span>
        <span className="min-w-0"><span className="block truncate font-medium">{video.name}</span><span className="mt-0.5 block text-sm text-muted">{[info && formatDuration(Math.round(info.seconds)), size(video.size), new Date(video.at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(", ")}</span></span>
      </label>
      {choice && (
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:pl-8">
          <input aria-label={`Title of ${video.name}`} className="field" maxLength={120} value={choice.title} onChange={(e) => onEdit({ title: e.target.value })} />
          <div className="flex flex-wrap gap-3 sm:flex-nowrap">
            <select aria-label={`Category of ${video.name}`} className="field" value={choice.category} onChange={(e) => onEdit({ category: e.target.value })}>{VIDEO_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.short}</option>)}</select>
            {categoryBySlug(choice.category)?.layout === "trailer" && <select aria-label={`Trailer length of ${video.name}`} className="field" value={choice.format} onChange={(e) => onEdit({ format: e.target.value as "short" | "long" })}><option value="short">Short-Form</option><option value="long">Long-Form</option></select>}
            <select aria-label={`Music of ${video.name}`} className="field" value={choice.music ?? ""} onChange={(e) => onEdit({ music: (e.target.value || undefined) as Choice["music"] })}><option value="">Music: automatic</option><option value="none">No music</option>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </div>
        </div>
      )}
    </li>
  );
}
