"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveProject, type ProjectInput } from "@/app/admin/actions";
import { formatDuration, playable, youtubeId } from "@/lib/media";
import { CATEGORIES, categoryBySlug } from "@/lib/site";
import type { Project } from "@/lib/types";
import { MusicField, type MusicChoice } from "./music-field";
import { UploadField } from "./upload-field";
import { frameOf, secondsOf } from "./video";

export function ProjectForm({ project, category }: { project: Project | null; category: string }) {
  const router = useRouter();
  const isFile = project?.video?.startsWith("/");
  const [v, setV] = useState({
    title: project?.title ?? "",
    description: project?.description ?? "",
    category: project?.category ?? category,
    client: project?.client ?? "",
    type: project?.type ?? "",
    format: project?.format ?? ("short" as const),
    thumbnail: project?.thumbnail ?? "",
    youtube: project?.youtube ?? "",
    duration: project?.duration ?? "",
    date: project?.date ?? "",
    featured: project?.featured ?? false,
    music: (project?.music ?? "") as MusicChoice,
    published: project ? project.published !== false : false,
  });
  const [file, setFile] = useState(isFile ? project!.video! : "");
  const [link, setLink] = useState(isFile ? "" : (project?.video ?? ""));
  const [source, setSource] = useState<"link" | "file">(isFile ? "file" : "link");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [frame, setFrame] = useState<File | null>(null);
  const [busy, setBusy] = useState({ poster: false, video: false });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [saving, start] = useTransition();

  const set = (patch: Partial<typeof v>) => { setV((prev) => ({ ...prev, ...patch })); setSaved(""); };
  const chosen = categoryBySlug(v.category) ?? CATEGORIES[0];
  const isImage = chosen.layout === "gallery";
  const uploading = busy.poster || (busy.video && !isImage);
  const hasYoutube = Boolean(youtubeId(v.youtube) ?? (source === "link" ? youtubeId(link) : null));

  function onVideo(path: string, picked?: File) {
    setFile(path);
    setSaved("");
    setVideoFile(picked ?? null);
    if (picked) secondsOf(path).then((s) => s && setV((prev) => ({ ...prev, duration: prev.duration || formatDuration(s) })), () => {});
  }

  const grabFrame = () => frameOf(file, file.split("/").pop()!).then(setFrame, () => setError("Couldn’t read a frame from this video. Upload a poster image instead."));
  function submit(published: boolean) {
    setError("");
    setSaved("");
    start(async () => {
      const input: ProjectInput = { ...v, music: v.music || undefined, published, video: source === "file" ? file : link };
      const res = await saveProject(project?.id ?? null, input).catch(() => ({ ok: false as const, error: "Couldn’t save. Check that npm run dev is still running." }));
      if (!res.ok) return setError(res.error);
      if (!project) return router.push(`/admin/projects/?category=${v.category}`);
      set({ published });
      setSaved(published ? "Saved. The live site follows in a few minutes." : "Saved as a draft. It stays on this computer.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <Link href={`/admin/projects/?category=${v.category}`} className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm text-muted hover:text-white"><ArrowLeft size={16} /> Projects</Link>
      <h1 className="mb-8 text-3xl font-semibold tracking-[-0.035em] md:text-4xl">{project ? "Edit project" : "Add project"}</h1>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="space-y-7">
          <fieldset>
            <legend className="label">Category</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <label key={c.slug} className={`chip ${v.category === c.slug ? "is-on" : ""}`}>
                  <input type="radio" name="category" className="sr-only" checked={v.category === c.slug} onChange={() => set({ category: c.slug })} />{c.short}
                </label>
              ))}
            </div>
          </fieldset>
          {chosen.layout === "trailer" && (
            <fieldset>
              <legend className="label">Trailer length</legend>
              <div className="flex gap-6">
                {(["short", "long"] as const).map((f) => (
                  <label key={f} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[0.9375rem]"><input type="radio" name="format" className="size-4 accent-white" checked={v.format === f} onChange={() => set({ format: f })} />{f === "short" ? "Short-Form" : "Long-Form"}</label>
                ))}
              </div>
            </fieldset>
          )}
          <div><label className="label" htmlFor="title">Title</label><input id="title" className="field" maxLength={120} value={v.title} onChange={(e) => set({ title: e.target.value })} /></div>
          <div><label className="label" htmlFor="description">Description (optional)</label><textarea id="description" className="field" rows={4} maxLength={1000} value={v.description} onChange={(e) => set({ description: e.target.value })} /></div>
          <div className="grid gap-7 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="type">Project type (optional)</label>
              <input id="type" className="field" list="types" maxLength={60} value={v.type} onChange={(e) => set({ type: e.target.value })} />
              <datalist id="types">{chosen.types.map((t) => <option key={t} value={t} />)}</datalist>
            </div>
            <div><label className="label" htmlFor="client">Client name (optional)</label><input id="client" className="field" maxLength={80} value={v.client} onChange={(e) => set({ client: e.target.value })} /></div>
            <div><label className="label" htmlFor="date">Date (optional)</label><input id="date" type="date" className="field" value={v.date} onChange={(e) => set({ date: e.target.value })} /></div>
            {!isImage && <div><label className="label" htmlFor="duration">Duration (optional)</label><input id="duration" className="field" placeholder="12:30" value={v.duration} onChange={(e) => set({ duration: e.target.value })} /></div>}
          </div>
          <MusicField value={v.music} category={v.category} onChange={(music) => set({ music })} />
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" id="featured" className="mt-1 size-4 accent-white" checked={v.featured} onChange={(e) => set({ featured: e.target.checked })} />
            <span><span className="block text-[0.9375rem] font-medium">Featured</span><span className="text-sm text-muted">Shown first in its section on the home page.</span></span>
          </label>
        </div>

        <div className="space-y-8">
          {!isImage && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium">Video</span>
                <div className="flex gap-4 text-sm" role="group" aria-label="Video source">
                  {(["link", "file"] as const).map((s) => <button key={s} type="button" aria-pressed={source === s} disabled={busy.video} onClick={() => setSource(s)} className={`min-h-9 border-b ${source === s ? "border-white" : "border-transparent text-muted hover:text-white"}`}>{s === "file" ? "Add a file" : "Use a link"}</button>)}
                </div>
              </div>
              {source === "file" ? (
                <>
                  <UploadField id="video" label="Video file" kind="video" value={file} saved={project?.video ?? ""} onChange={onVideo} onBusy={(b) => setBusy((s) => ({ ...s, video: b }))} />
                  <p className="hint">Best for short clips. GitHub Pages allows 1 GB for the whole site, so put longer videos on YouTube.</p>
                </>
              ) : (
                <>
                  <input type="url" aria-label="Video link" className="field" placeholder="https://www.youtube.com/watch?v=" value={link} onChange={(e) => { setLink(e.target.value); setSaved(""); }} />
                  <p className="hint">YouTube, Vimeo, Streamable, Google Drive, or a direct .mp4 link.</p>
                  <LinkPreview url={link} />
                </>
              )}
            </div>
          )}
          <div>
            <span className="label">{isImage ? "Thumbnail image" : "Poster image"}</span>
            <UploadField id="poster" label={isImage ? "Thumbnail image" : "Poster image"} kind="image" value={v.thumbnail} saved={project?.thumbnail ?? ""} incoming={frame} onBusy={(b) => setBusy((s) => ({ ...s, poster: b }))} onChange={(path) => set({ thumbnail: path })} />
            {!isImage && source === "file" && videoFile && !v.thumbnail && !busy.poster && <button type="button" onClick={() => grabFrame()} className="btn btn-line mt-3 !min-h-10 !text-sm">Use a frame from the video</button>}
            <p className="hint">{isImage ? "Shown at its original proportions, never cropped. 1920 × 1080 is ideal." : hasYoutube && !v.thumbnail ? "If you leave this empty, the YouTube thumbnail is used." : chosen.layout === "vertical" ? "The still people see before they press play. 9:16 works best." : "The still people see before they press play. 16:9 works best."}</p>
          </div>
          {!isImage && !(source === "link" && youtubeId(link)) && (
            <div>
              <label className="label" htmlFor="youtube">Also on YouTube (optional)</label>
              <input id="youtube" type="url" className="field" placeholder="https://www.youtube.com/watch?v=" value={v.youtube} onChange={(e) => set({ youtube: e.target.value })} />
              <p className="hint">Adds a button to watch it on YouTube. For a Google Drive video, visitors then watch this copy, because Drive stops playing a video for a while after many views.</p>
            </div>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 z-10 mt-12 border-t border-line-strong bg-ink py-4">
        <div aria-live="polite">
          {error && <p role="alert" className="mb-3 text-sm text-[#ff8a80]">{error}</p>}
          {saved && <p className="mb-3 text-sm">{saved}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-solid disabled:opacity-50" disabled={saving || uploading} onClick={() => submit(true)}>{saving ? "Saving…" : uploading ? "Adding file…" : v.published ? "Save changes" : "Publish"}</button>
          <button type="button" className="btn btn-line disabled:opacity-50" disabled={saving || uploading} onClick={() => submit(false)}>{v.published ? "Unpublish" : "Save as draft"}</button>
        </div>
      </div>
    </form>
  );
}

export function LinkPreview({ url }: { url: string }) {
  const play = playable(url);
  if (!play || url.startsWith("/")) return null;
  return play.kind === "embed"
    ? <iframe src={play.src} title="Video preview" allow="fullscreen; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" className={`mt-3 rounded-sm border-0 bg-black ${play.vertical ? "mx-auto block aspect-[9/16] h-80" : "aspect-video w-full"}`} />
    : <video src={play.src} controls playsInline preload="metadata" className="mt-3 max-h-80 w-full bg-black" />;
}
