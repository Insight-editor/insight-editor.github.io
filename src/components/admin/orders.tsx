"use client";

import { ArrowUpRight, Download as DownloadIcon, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteOrder, discardFile, importDownload, listDownloads, saveOrder, type OrderInput } from "@/app/admin/actions";
import type { Download } from "@/lib/downloads";
import { orderId, orderLink } from "@/lib/fiverr";
import imageLoader from "@/lib/image-loader";
import { formatDuration } from "@/lib/media";
import { categoryBySlug } from "@/lib/site";
import type { Order, Picture } from "@/lib/types";
import { DetailFields, EMPTY, isGallery, LinkStatus, tidyLink, titleFrom, titleOf, useLinkCheck } from "./import-fields";
import { LinkPreview } from "./project-form";
import { UploadField } from "./upload-field";
import { frameOf, secondsOf } from "./video";

/** An order, with what its project on the website says now. */
export type OrderRow = Order & { picture: Picture | null; status: "Registered" | "Draft" | "Published" };

const icon = "grid size-10 place-items-center text-muted transition-colors hover:bg-white/8 hover:text-white";

export function Orders({ rows }: { rows: OrderRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<OrderRow | "new" | null>(rows.length ? null : "new");
  const [doomed, setDoomed] = useState<OrderRow | null>(null);
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  if (editing) {
    const row = editing === "new" ? null : editing;
    return <OrderForm key={row?.id ?? "new"} row={row} onBack={rows.length ? () => setEditing(null) : undefined} onDone={(message) => { setNote(message); setEditing(null); router.refresh(); window.scrollTo({ top: 0 }); }} />;
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-strong pb-4">
        <p role="status" className="text-[0.9375rem] text-muted">{note || `${rows.length} ${rows.length === 1 ? "order" : "orders"}`}</p>
        <button type="button" className="btn btn-solid !min-h-11" onClick={() => { setNote(""); setEditing("new"); }}><Plus size={17} /> Add order</button>
      </div>
      <ul>
        {rows.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line py-3 sm:flex-nowrap">
            <button type="button" onClick={() => setEditing(o)} className="flex min-w-0 flex-1 basis-full items-center gap-4 text-left sm:basis-64">
              <span className="block aspect-video w-24 shrink-0 bg-panel bg-cover bg-center sm:w-28" style={o.picture ? { backgroundImage: `url("${imageLoader({ src: o.picture.src, width: 320 })}")` } : undefined} />
              <span className="min-w-0">
                <span className="block truncate font-medium">{o.title}</span>
                <span className="mt-0.5 block truncate text-sm text-muted">{[o.id, o.client, categoryBySlug(o.category)?.short].filter(Boolean).join(", ")}</span>
              </span>
            </button>
            <span className="flex w-24 items-center gap-2 text-sm"><i className={`size-1.5 ${o.status === "Published" ? "bg-red" : "bg-[#5a5a5a]"}`} />{o.status}</span>
            <span className="ml-auto flex">
              <a href={orderLink(o.id)} target="_blank" rel="noopener noreferrer" className={icon} aria-label={`Open order ${o.id} on Fiverr`}><ArrowUpRight size={17} /></a>
              <button type="button" className={icon} aria-label={`Edit order ${o.id}`} onClick={() => setEditing(o)}><Pencil size={16} /></button>
              <button type="button" className={icon} aria-label={`Remove order ${o.id}`} onClick={() => { setDoomed(o); dialog.current?.showModal(); }}><Trash2 size={16} /></button>
            </span>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} aria-labelledby="forget-title" className="m-auto w-[min(26rem,92vw)] rounded-sm border border-line-strong bg-panel p-6 text-white backdrop:bg-black/75">
        <h2 id="forget-title" className="text-xl font-semibold tracking-[-0.02em]">Remove order {doomed?.id}?</h2>
        <p className="mt-2 text-[0.9375rem] text-muted">{doomed?.status === "Registered" ? "This removes it from the list here. Nothing changes on Fiverr." : "This removes it from the list here. The project made from it stays in Projects, and nothing changes on Fiverr."}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line !min-h-11" onClick={() => dialog.current?.close()}>Keep it</button>
          <button type="button" className="btn !min-h-11 bg-[#c02a20] text-white" disabled={busy} onClick={() => start(async () => { if (doomed) await deleteOrder(doomed.id); dialog.current?.close(); router.refresh(); })}>Remove order</button>
        </div>
      </dialog>
    </>
  );
}

function OrderForm({ row, onBack, onDone }: { row: OrderRow | null; onBack?: () => void; onDone: (message: string) => void }) {
  const [v, setV] = useState<OrderInput>({
    ...EMPTY, id: row?.id ?? "", client: row?.client ?? "", showClient: row?.showClient ?? false, permission: row?.permission ?? false,
    ...(row && { title: row.title, category: row.category, format: row.format ?? "short", description: row.description ?? "", duration: row.duration ?? "", date: row.date ?? "", featured: row.featured ?? false, source: row.video ?? "", thumbnail: row.thumbnail ?? "", music: row.music ?? "" }),
  });
  const [from, setFrom] = useState<"downloads" | "link" | "file">(row?.video?.startsWith("/") ? "file" : row?.video ? "link" : "downloads");
  const [frame, setFrame] = useState<File | null>(null);
  const [uploads, setUploads] = useState({ video: false, picture: false });
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const set = (patch: Partial<OrderInput>) => { setV((prev) => ({ ...prev, ...patch })); setError(""); };
  const id = orderId(v.id);
  const image = isGallery(v.category);
  const local = v.source.startsWith("/");
  const live = row?.status === "Published";
  const check = useLinkCheck(v.source, (found) => setV((prev) => ({ ...prev, title: prev.title || titleOf(found) })));
  const busy = saving || uploads.video || uploads.picture || check.busy;

  /** A finished video was added: fill in what can be read from it. */
  function added(path: string, name: string) {
    setV((prev) => ({ ...prev, source: path, title: prev.title || titleFrom(name) }));
    setError("");
    secondsOf(path).then((s) => s && setV((prev) => ({ ...prev, duration: formatDuration(s) })), () => {});
    if (!v.thumbnail && !v.thumbnailUrl) frameOf(path, name).then(setFrame, () => setError("Couldn’t make a poster from this video. Add a thumbnail instead."));
  }
  const drop = () => { if (local && v.source !== row?.video) void discardFile(v.source); set({ source: "", duration: "" }); };
  const back = () => { for (const f of [local ? v.source : "", v.thumbnail]) if (f && f !== row?.video && f !== row?.thumbnail) void discardFile(f); onBack?.(); };

  const submit = (publish: boolean) => start(async () => {
    const res = await saveOrder(row?.id ?? null, v, publish).catch(() => ({ ok: false as const, error: "Couldn’t save. Check that npm run dev is still running." }));
    if (!res.ok) return setError(res.error);
    onDone(publish ? `“${v.title}” is in ${categoryBySlug(v.category)?.short}. The live site follows in a few minutes.` : `Order ${id} saved.`);
  });

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="space-y-8">
          <div>
            <label className="label" htmlFor="order-id">Fiverr order link or number</label>
            <input id="order-id" className="field" placeholder="https://www.fiverr.com/orders/FO…/activities" value={v.id} onChange={(e) => set({ id: e.target.value })} />
            {id ? (
              <p className="mt-2 flex flex-wrap items-center gap-x-5 text-sm"><span>Order <span className="font-pixel">{id}</span></span>
                <a href={orderLink(id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5"><span className="link">Open it on Fiverr</span> <ArrowUpRight size={15} /></a></p>
            ) : v.id.trim() ? <p className="mt-2 text-sm text-[#ff8a80]">There’s no order number in this. It looks like FO4235C8CE686.</p> : null}
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6">
              <span className="text-sm font-medium">{image ? "Final image" : "Final video"}</span>
              {!image && !v.source.startsWith("/") && (
                <div className="flex gap-4 text-sm" role="group" aria-label="Where the video is">
                  {([["downloads", "Downloads"], ["link", "Use a link"], ["file", "Add a file"]] as const).map(([s, label]) => <button key={s} type="button" aria-pressed={from === s} disabled={uploads.video} onClick={() => setFrom(s)} className={`min-h-9 border-b ${from === s ? "border-white" : "border-transparent text-muted hover:text-white"}`}>{label}</button>)}
                </div>
              )}
            </div>
            {image ? (
              <>
                <input type="url" aria-label="Google Drive link of the image" className="field" placeholder="Google Drive link of the image" value={v.source} onChange={(e) => set({ source: e.target.value })} />
                <LinkStatus check={check} />
                {!v.source && <p className="hint">Or leave this empty and add the image under Thumbnail.</p>}
              </>
            ) : local ? (
              <>
                <video src={v.source} controls playsInline preload="metadata" className="max-h-96 w-full rounded-sm bg-black" />
                <button type="button" onClick={drop} className="mt-1 min-h-10 text-sm text-muted hover:text-white">Choose another video</button>
              </>
            ) : from === "downloads" ? (
              <Downloads onTaken={added} />
            ) : from === "link" ? (
              <>
                <input type="url" aria-label="Video link" className="field" placeholder="Google Drive or YouTube link" value={v.source} onChange={(e) => set({ source: tidyLink(e.target.value) })} />
                {/fiverr\.com/.test(v.source) ? <p className="mt-2 text-sm text-[#ff8a80]">Fiverr only shows this to you and the client, so visitors couldn’t play it. Download the video there, then pick it under Downloads.</p> : <LinkStatus check={check} />}
                <LinkPreview url={v.source.trim()} />
              </>
            ) : (
              <UploadField id="order-video" label="Final video" kind="video" value="" saved="" onChange={(path, file) => added(path, file?.name ?? path)} onBusy={(b) => setUploads((s) => ({ ...s, video: b }))} />
            )}
          </div>

          <div>
            <label className="label" htmlFor="order-client">Client’s Fiverr username (optional)</label>
            <input id="order-client" className="field" maxLength={80} value={v.client} onChange={(e) => set({ client: e.target.value })} />
            <label className="mt-3 flex min-h-10 cursor-pointer items-center gap-3 text-[0.9375rem]"><input type="checkbox" className="size-4 accent-white" checked={v.showClient} onChange={(e) => set({ showClient: e.target.checked })} />Show this name on the website</label>
            <p className="hint">Order numbers and names stay on this computer unless you turn this on.</p>
          </div>
        </div>

        <div className="space-y-7">
          <DetailFields value={v} set={set} savedThumbnail={row?.thumbnail ?? ""} frame={frame} onBusy={(b) => setUploads((s) => ({ ...s, picture: b }))} />
          <label className="flex cursor-pointer items-start gap-3 border-t border-line pt-6">
            <input type="checkbox" className="mt-1 size-4 accent-white" checked={v.permission} onChange={(e) => set({ permission: e.target.checked })} />
            <span><span className="block text-[0.9375rem] font-medium">The client agreed to show this work</span><span className="text-sm text-muted">Needed to publish. Fiverr asks sellers for the client’s permission before showing delivered work elsewhere.</span></span>
          </label>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 mt-12 border-t border-line-strong bg-ink py-4">
        {error && <p role="alert" className="mb-3 text-sm text-[#ff8a80]">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-solid disabled:opacity-50" disabled={busy} onClick={() => submit(true)}>{saving ? "Saving…" : uploads.video || uploads.picture ? "Adding file…" : live ? "Save changes" : "Publish to Portfolio"}</button>
          <button type="button" className="btn btn-line disabled:opacity-50" disabled={busy} onClick={() => submit(false)}>{live ? "Unpublish" : "Save for later"}</button>
          {onBack && <button type="button" className="min-h-11 px-3 text-[0.9375rem] text-muted hover:text-white" onClick={back}>Back to orders</button>}
          {row?.project && row.status !== "Registered" && <Link href={`/admin/projects/${row.project}`} className="link ml-auto text-sm">Open the project</Link>}
        </div>
      </div>
    </form>
  );
}

const ago = (at: number) => {
  const min = Math.round((Date.now() - at) / 60_000);
  return min < 1 ? "just now" : min < 60 ? `${min} min ago` : min < 1440 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} d ago`;
};

/** Watches the Downloads folder, so a video saved from the order page shows up here by itself. */
function Downloads({ onTaken }: { onTaken: (path: string, name: string) => void }) {
  const [files, setFiles] = useState<Download[] | null>(null);
  const [taking, setTaking] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      clearTimeout(timer);
      if (!document.hidden) {
        const found = await listDownloads().catch(() => null);
        if (stopped) return;
        if (found) setFiles(found);
      }
      timer = setTimeout(look, 3000);
    };
    void look();
    window.addEventListener("focus", look);
    return () => { stopped = true; clearTimeout(timer); window.removeEventListener("focus", look); };
  }, []);
  const take = async (name: string) => {
    setTaking(name);
    setError("");
    const res = await importDownload(name).catch(() => ({ ok: false as const, error: "Couldn’t copy the file. Check that npm run dev is still running." }));
    setTaking("");
    if (res.ok) onTaken(res.path, name);
    else setError(res.error);
  };
  return (
    <div>
      {files?.length ? (
        <ul className="border-t border-line-strong">
          {files.map((f) => (
            <li key={f.name} className="flex items-center gap-4 border-b border-line-strong py-2.5">
              <span className="min-w-0 flex-1"><span className="block truncate text-[0.9375rem]">{f.name}</span><span className="block text-sm text-muted">{f.problem ?? `${(f.size / 1048576).toFixed(1)} MB, ${ago(f.at)}`}</span></span>
              {!f.problem && <button type="button" aria-label={`Use ${f.name}`} className="btn btn-line !min-h-10 !px-4 !text-sm disabled:opacity-50" disabled={Boolean(taking)} onClick={() => take(f.name)}><DownloadIcon size={15} />{taking === f.name ? "Adding…" : "Use this"}</button>}
            </li>
          ))}
        </ul>
      ) : <p className="rounded-sm border border-dashed border-[#4a4a4a] px-5 py-8 text-center text-[0.9375rem] text-muted">{files ? "No new videos in your Downloads folder yet." : "Looking in your Downloads folder…"}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-[#ff8a80]">{error}</p>}
      <p className="hint">Open the order on Fiverr and download the final video. It appears here by itself.</p>
    </div>
  );
}
