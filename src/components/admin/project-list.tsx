"use client";

import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2 } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { deleteProject, reorderProjects, setPublished } from "@/app/admin/actions";
import { metaOf } from "@/components/site/viewer";
import imageLoader from "@/lib/image-loader";
import { clippable } from "@/lib/media";
import { CATEGORIES } from "@/lib/site";
import type { Work } from "@/lib/types";

const icon = "grid size-10 place-items-center text-muted transition-colors hover:bg-white/8 hover:text-white disabled:opacity-25";

type RowProps = {
  project: Work; index: number; count: number; busy: boolean;
  onMove: (by: number) => void; onDrop: () => void; onToggle: () => void; onDelete: () => void;
};

function Row({ project, index, count, busy, onMove, onDrop, onToggle, onDelete }: RowProps) {
  const controls = useDragControls();
  const poster = project.picture && imageLoader({ src: project.picture.src, width: 320 });
  const live = project.published !== false;
  return (
    <Reorder.Item value={project} dragListener={false} dragControls={controls} onDragEnd={onDrop} whileDrag={{ backgroundColor: "#161616", zIndex: 5 }}
      className="relative flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-ink py-3 sm:flex-nowrap">
      <span onPointerDown={(e) => controls.start(e)} className="hidden cursor-grab touch-none p-1 text-[#6a6a6a] hover:text-white active:cursor-grabbing sm:block" aria-hidden><GripVertical size={18} /></span>
      <Link href={`/admin/projects/${project.id}`} className="flex min-w-0 flex-1 basis-full items-center gap-4 sm:basis-52">
        <span className="block aspect-video w-24 shrink-0 bg-panel bg-cover bg-center sm:w-28" style={poster ? { backgroundImage: `url("${poster}")` } : undefined} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{project.title}</span>
          {project.featured && <span className="mt-1 flex items-center gap-1.5 text-xs"><i className="size-1.5 bg-red" />Featured</span>}
          <span className="mt-0.5 block truncate text-sm text-muted">{[metaOf(project), clippable(project.video) && !project.preview && "No hover clip yet"].filter(Boolean).join(", ")}</span>
        </span>
      </Link>
      <button type="button" role="switch" aria-checked={live} aria-label={`Publish ${project.title}`} onClick={onToggle} disabled={busy} className="flex min-h-10 items-center gap-2.5 text-sm">
        <span className={`flex h-5 w-9 items-center p-0.5 transition-colors duration-300 ${live ? "bg-white" : "bg-[#3a3a3a]"}`}><span className={`size-4 transition-transform duration-300 ease-out ${live ? "translate-x-4 bg-ink" : "bg-[#a0a0a0]"}`} /></span>
        <span className="w-[4.5rem] text-left text-muted">{live ? "Published" : "Draft"}</span>
      </button>
      <span className="ml-auto flex">
        <button type="button" className={icon} aria-label={`Move ${project.title} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={17} /></button>
        <button type="button" className={icon} aria-label={`Move ${project.title} down`} disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={17} /></button>
        <Link href={`/admin/projects/${project.id}`} className={icon} aria-label={`Edit ${project.title}`}><Pencil size={16} /></Link>
        <button type="button" className={icon} aria-label={`Delete ${project.title}`} onClick={onDelete}><Trash2 size={16} /></button>
      </span>
    </Reorder.Item>
  );
}

export function ProjectList({ initial, start }: { initial: Work[]; start: string }) {
  const [all, setAll] = useState(initial);
  const [tab, setTab] = useState<string>(start);
  const [error, setError] = useState("");
  const [doomed, setDoomed] = useState<Work | null>(null);
  const [busy, run] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const dragged = useRef<Work[] | null>(null);
  const shown = all.filter((p) => p.category === tab);

  const setOrder = (next: Work[]) => {
    dragged.current = next;
    setAll((prev) => [...prev.filter((p) => p.category !== tab), ...next]);
  };
  const persist = () => {
    const order = dragged.current;
    if (!order) return;
    dragged.current = null;
    run(async () => {
      const res = await reorderProjects(order.map((p) => p.id));
      setError(res.ok ? "" : res.error);
    });
  };
  const move = (index: number, by: number) => {
    const next = [...shown];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setOrder(next);
    persist();
  };
  const toggle = (p: Work) => run(async () => {
    const res = await setPublished(p.id, p.published === false);
    setError(res.ok ? "" : `${p.title}: ${res.error}`);
    if (res.ok) setAll((prev) => prev.map((x) => (x.id === p.id ? { ...x, published: p.published === false } : x)));
  });
  const remove = (p: Work) => run(async () => {
    const res = await deleteProject(p.id);
    setError(res.ok ? "" : res.error);
    if (res.ok) setAll((prev) => prev.filter((x) => x.id !== p.id));
    dialog.current?.close();
  });

  return (
    <>
      <div role="group" aria-label="Category" className="flex gap-6 overflow-x-auto border-b border-line-strong">
        {CATEGORIES.map((c) => (
          <button key={c.slug} type="button" aria-pressed={tab === c.slug} onClick={() => setTab(c.slug)} className={`min-h-12 shrink-0 border-b-2 text-[0.9375rem] transition-colors duration-200 ${tab === c.slug ? "border-white text-white" : "border-transparent text-muted hover:text-white"}`}>
            {c.short} <span className="ml-1 text-muted">{all.filter((p) => p.category === c.slug).length}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 border border-red/60 bg-red/10 px-4 py-3 text-sm">{error}</p>}
      {shown.length ? (
        <Reorder.Group axis="y" values={shown} onReorder={setOrder} as="ul">
          {shown.map((p, i) => (
            <Row key={p.id} project={p} index={i} count={shown.length} busy={busy} onMove={(by) => move(i, by)} onDrop={persist} onToggle={() => toggle(p)}
              onDelete={() => { setDoomed(p); dialog.current?.showModal(); }} />
          ))}
        </Reorder.Group>
      ) : (
        <div className="py-20 text-center">
          <p className="text-muted">Nothing in {CATEGORIES.find((c) => c.slug === tab)!.short.toLowerCase()} yet.</p>
          <Link href={`/admin/projects/new?category=${tab}`} className="btn btn-line mt-5">Add the first one</Link>
        </div>
      )}
      <dialog ref={dialog} aria-labelledby="delete-title" className="m-auto w-[min(26rem,92vw)] border border-line-strong bg-panel rounded-sm p-6 text-white backdrop:bg-black/75">
        <h2 id="delete-title" className="text-xl font-semibold tracking-[-0.02em]">Delete “{doomed?.title}”?</h2>
        <p className="mt-2 text-[0.9375rem] text-muted">This removes the project and its files in this folder for good. To hide it instead, switch it to draft.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line !min-h-11" onClick={() => dialog.current?.close()}>Keep it</button>
          <button type="button" className="btn !min-h-11 bg-[#c02a20] text-white" disabled={busy} onClick={() => doomed && remove(doomed)}>{busy ? "Deleting…" : "Delete project"}</button>
        </div>
      </dialog>
    </>
  );
}
