"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { discardFile, importProject } from "@/app/admin/actions";
import { DetailFields, DrivePicture, EMPTY, isGallery, KNOWN, LinkStatus, tidyLink, titleOf, useLinkCheck } from "./import-fields";
import { LinkPreview } from "./project-form";

export function LinkImport({ className = "btn btn-line !min-h-11" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Plus size={17} /> Import from a link</button>
      {open && <ImportDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState(EMPTY);
  const [publish, setPublish] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const set = (patch: Partial<typeof v>) => { setV((prev) => ({ ...prev, ...patch })); setError(""); };
  const check = useLinkCheck(v.source, (found) => setV((prev) => ({
    ...prev,
    title: prev.title || titleOf(found),
    category: found.kind === "image" ? "thumbnails" : /\/shorts\//.test(prev.source) ? "short-form" : isGallery(prev.category) ? EMPTY.category : prev.category,
  })));
  const strange = v.source.trim() && !KNOWN.test(v.source);

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const close = () => {
    if (saving) return;
    // The server keeps the file if a project uses it.
    if (v.thumbnail) void discardFile(v.thumbnail);
    onClose();
  };
  const submit = () => start(async () => {
    const res = await importProject(v, publish).catch(() => ({ ok: false as const, error: "Couldn’t save. Check that npm run dev is still running." }));
    if (!res.ok) return setError(res.error);
    onClose();
    router.push(`/admin/projects/?category=${v.category}&added=${res.id}`);
    router.refresh();
  });

  return (
    <dialog ref={dialog} aria-labelledby="link-title" onCancel={(e) => { e.preventDefault(); close(); }}
      className="m-auto max-h-[92dvh] w-[min(62rem,94vw)] flex-col overflow-hidden rounded-sm border border-line-strong bg-raise p-0 text-white backdrop:bg-black/80 open:flex">
      <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-3 md:px-8">
        <h2 id="link-title" className="text-xl font-semibold tracking-[-0.02em]">Import from a link</h2>
        <button type="button" aria-label="Close" onClick={close} className="-mr-2 grid size-11 place-items-center text-muted hover:text-white"><X size={20} /></button>
      </div>
      <div className="grid min-h-0 gap-8 overflow-y-auto px-5 py-6 md:grid-cols-2 md:gap-10 md:px-8">
        <div>
          <label className="label" htmlFor="link-url">Google Drive or YouTube link</label>
          <input id="link-url" type="url" autoFocus className="field" placeholder="Paste a link" value={v.source} onChange={(e) => set({ source: tidyLink(e.target.value) })} />
          {strange ? <p className="mt-2 text-sm text-[#ff8a80]">This isn’t a Google Drive or YouTube link. For other sites, use Add Project.</p> : <LinkStatus check={check} />}
          {check.result?.ok ? (check.result.kind === "video" ? <LinkPreview url={v.source.trim()} /> : <DrivePicture url={v.source.trim()} />) : (
            <div className="hint space-y-2">
              <p>YouTube: the video can be Public or Unlisted.</p>
              <p>Google Drive: open Share and set General access to “Anyone with the link”.</p>
              <p>The video keeps playing from there, so it takes no space on GitHub.</p>
            </div>
          )}
        </div>
        <div className="space-y-6"><DetailFields value={v} set={set} savedThumbnail="" onBusy={setUploading} /></div>
      </div>
      <div className="shrink-0 border-t border-line px-5 py-4 md:px-8">
        {error && <p role="alert" className="mb-3 text-sm text-[#ff8a80]">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="radiogroup" aria-label="Status" className="flex gap-2">
            {[true, false].map((p) => <label key={String(p)} className={`chip ${publish === p ? "is-on" : ""}`}><input type="radio" name="import-status" className="sr-only" checked={publish === p} onChange={() => setPublish(p)} />{p ? "Published" : "Draft"}</label>)}
          </div>
          <button type="button" className="btn btn-solid disabled:opacity-50" disabled={saving || uploading || check.busy || !v.source} onClick={submit}>{saving ? "Importing…" : publish ? "Publish to Portfolio" : "Save as draft"}</button>
        </div>
      </div>
    </dialog>
  );
}
