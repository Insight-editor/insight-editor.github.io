"use client";

import { Check, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { inspectLink, type ImportInput } from "@/app/admin/actions";
import type { LinkCheck } from "@/lib/links";
import { driveFile, youtubeId } from "@/lib/media";
import { CATEGORIES, categoryBySlug } from "@/lib/site";
import { MusicField } from "./music-field";
import { UploadField } from "./upload-field";

/** Links that can be looked up. */
export const KNOWN = /google\.com|youtube\.com|youtu\.be/;
export const isGallery = (category: string) => categoryBySlug(category)?.layout === "gallery";
export const EMPTY: ImportInput = { title: "", category: CATEGORIES[0].slug, format: "short", description: "", duration: "", date: "", featured: false, source: "", thumbnail: "", thumbnailUrl: "", music: "" };

/** "SMP_Trailer-final v2.mp4" to "SMP Trailer final v2" */
const titleFromFile = (file: string) => file.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

/** A file name needs tidying; a YouTube title is already a title. */
export const titleOf = (found: { name: string; from: "drive" | "youtube" }) => (found.from === "youtube" ? found.name.slice(0, 120) : titleFromFile(found.name));
export const titleFrom = titleFromFile;

/** "youtu.be/…" copied without https:// works too. */
export const tidyLink = (raw: string) => raw.trim().replace(/^(?:http:\/\/)?(?=(?:[\w-]+\.)*(?:youtube\.com|youtu\.be|google\.com)\/)/, "https://");

/** Asks this computer's local server whether visitors can open the Drive or YouTube link, a moment after the link was pasted. */
export function useLinkCheck(url: string, onFound?: (found: Extract<LinkCheck, { ok: true }>) => void) {
  const [state, setState] = useState<{ url: string; result: LinkCheck } | null>(null);
  const [round, setRound] = useState(0);
  const wanted = KNOWN.test(url) ? url.trim() : "";
  useEffect(() => {
    if (!wanted) return;
    let stale = false;
    setState(null);
    const t = setTimeout(async () => {
      const result = await inspectLink(wanted).catch((): LinkCheck => ({ ok: false, certain: false, error: "Couldn’t check the link. Is npm run dev still running?" }));
      if (stale) return;
      setState({ url: wanted, result });
      if (result.ok) onFound?.(result);
    }, 350);
    return () => { stale = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, round]);
  return { result: state?.url === wanted ? state.result : null, busy: Boolean(wanted) && state?.url !== wanted, again: () => setRound((n) => n + 1) };
}

export function LinkStatus({ check }: { check: ReturnType<typeof useLinkCheck> }) {
  const { result, busy, again } = check;
  return (
    <div aria-live="polite" className="mt-2 text-sm">
      {busy && <p className="flex items-center gap-2 text-muted"><LoaderCircle size={15} className="animate-spin" /> Checking the link…</p>}
      {result?.ok && <p className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /><span>Ready: {result.name}. Visitors can open this {result.kind}.</span></p>}
      {result && !result.ok && <p className="flex items-start gap-2 text-[#ff8a80]"><TriangleAlert size={16} className="mt-0.5 shrink-0" /><span>{result.error} <button type="button" onClick={again} className="link text-white">Check again</button></span></p>}
    </div>
  );
}

type Props = { value: ImportInput; set: (patch: Partial<ImportInput>) => void; savedThumbnail: string; frame?: File | null; onBusy: (busy: boolean) => void };

/** Title, category, description, thumbnail and featured: the same for every kind of import. */
export function DetailFields({ value: v, set, savedThumbnail, frame, onBusy }: Props) {
  const drive = Boolean(driveFile(v.source));
  return (
    <>
      <fieldset>
        <legend className="label">Category</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <label key={c.slug} className={`chip ${v.category === c.slug ? "is-on" : ""}`}><input type="radio" name="import-category" className="sr-only" checked={v.category === c.slug} onChange={() => set({ category: c.slug })} />{c.short}</label>
          ))}
        </div>
        {categoryBySlug(v.category)?.layout === "trailer" && (
          <div className="mt-3 flex gap-6">
            {(["short", "long"] as const).map((f) => <label key={f} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[0.9375rem]"><input type="radio" name="import-format" className="size-4 accent-white" checked={v.format === f} onChange={() => set({ format: f })} />{f === "short" ? "Short-Form" : "Long-Form"}</label>)}
          </div>
        )}
      </fieldset>
      <div><label className="label" htmlFor="import-title">Title</label><input id="import-title" className="field" maxLength={120} value={v.title} onChange={(e) => set({ title: e.target.value })} /></div>
      <div><label className="label" htmlFor="import-description">Description (optional)</label><textarea id="import-description" rows={3} className="field" maxLength={1000} value={v.description} onChange={(e) => set({ description: e.target.value })} /></div>
      {!(isGallery(v.category) && drive) && (
        <div>
          <span className="label">Thumbnail (optional)</span>
          {!v.thumbnail && <input type="url" aria-label="Thumbnail link" className="field mb-3" placeholder="Paste an image link, or add a picture below" value={v.thumbnailUrl} onChange={(e) => set({ thumbnailUrl: e.target.value })} />}
          <UploadField id="import-thumbnail" label="Thumbnail" kind="image" value={v.thumbnail} saved={savedThumbnail} incoming={frame} onBusy={onBusy} onChange={(thumbnail) => set({ thumbnail })} />
          {drive && !v.thumbnail && !v.thumbnailUrl && <p className="hint">If you leave this empty, Google Drive’s own preview picture is used.</p>}
          {youtubeId(v.source) && !v.thumbnail && !v.thumbnailUrl && <p className="hint">If you leave this empty, the YouTube thumbnail is used.</p>}
        </div>
      )}
      <MusicField value={v.music} category={v.category} onChange={(music) => set({ music })} />
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-4 accent-white" checked={v.featured} onChange={(e) => set({ featured: e.target.checked })} />
        <span><span className="block text-[0.9375rem] font-medium">Featured</span><span className="text-sm text-muted">Shown first in its section on the home page.</span></span>
      </label>
    </>
  );
}

export function DrivePicture({ url }: { url: string }) {
  const file = driveFile(url);
  return file && <img src={`https://drive.google.com/thumbnail?id=${file.id}&sz=w1000${file.key ? `&resourcekey=${encodeURIComponent(file.key)}` : ""}`} alt="Preview" referrerPolicy="no-referrer" className="mt-3 w-full rounded-sm bg-black" />;
}
