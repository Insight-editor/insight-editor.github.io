import { Plus } from "lucide-react";
import Link from "next/link";
import { LinkImport } from "@/components/admin/link-import";
import { PageTitle } from "@/components/admin/shell";
import { getAllProjects } from "@/lib/data";
import { CATEGORIES } from "@/lib/site";
import type { Project } from "@/lib/types";

export default async function Overview() {
  const all = await getAllProjects();
  const drafts = all.filter((p) => p.published === false);
  const count = (test: (p: Project) => boolean) => all.filter(test).length;
  const totals = [
    ["Projects", all.length],
    ["Videos", count((p) => p.category !== "thumbnails")],
    ["Thumbnails", count((p) => p.category === "thumbnails")],
    ["Drafts", drafts.length],
  ] as const;
  const most = Math.max(1, ...CATEGORIES.map((c) => count((p) => p.category === c.slug)));
  return (
    <>
      <PageTitle action={<div className="flex flex-wrap gap-3"><LinkImport /><Link href="/admin/projects/new" className="btn btn-solid !min-h-11"><Plus size={17} /> Add Project</Link></div>}>Overview</PageTitle>
      <dl className="grid grid-cols-2 border-y border-line-strong md:grid-cols-4">
        {totals.map(([label, n], i) => (
          <div key={label} className={`flex flex-col-reverse py-6 ${i ? "md:border-l md:border-line md:pl-6" : ""}`}>
            <dt className="mt-2 text-[0.9375rem] text-muted">{label}</dt>
            <dd className="font-pixel text-4xl md:text-5xl">{n}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-14 grid gap-14 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-medium">Projects by category</h2>
          <ul className="mt-4 space-y-5">
            {CATEGORIES.map((c) => {
              const n = count((p) => p.category === c.slug);
              return (
                <li key={c.slug}>
                  <Link href={`/admin/projects?category=${c.slug}`} className="group block">
                    <span className="flex justify-between text-[0.9375rem]"><span className="link">{c.short}</span><span className="text-muted">{n}</span></span>
                    <span className="mt-1.5 block h-1.5 bg-white/8"><span className="block h-full bg-white" style={{ width: `${(n / most) * 100}%` }} /></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-medium">Drafts</h2>
          {drafts.length ? (
            <ul className="mt-2">
              {drafts.slice(0, 6).map((p) => (
                <li key={p.id} className="border-b border-line">
                  <Link href={`/admin/projects/${p.id}`} className="group flex min-h-12 items-center justify-between gap-4 text-[0.9375rem]">
                    <span className="truncate"><span className="link">{p.title}</span></span>
                    <span className="shrink-0 text-muted">{CATEGORIES.find((c) => c.slug === p.category)?.short}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-muted">Projects you save without publishing show up here.</p>
          )}
        </section>
      </div>
    </>
  );
}
