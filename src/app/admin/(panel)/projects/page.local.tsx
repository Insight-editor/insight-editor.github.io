import { Plus } from "lucide-react";
import Link from "next/link";
import { LinkImport } from "@/components/admin/link-import";
import { ProjectList } from "@/components/admin/project-list";
import { PageTitle } from "@/components/admin/shell";
import { getAllProjects } from "@/lib/data";
import { CATEGORIES, categoryBySlug } from "@/lib/site";

export default async function Projects({ searchParams }: { searchParams: Promise<{ category?: string; added?: string }> }) {
  const { category, added } = await searchParams;
  const start = categoryBySlug(category ?? "")?.slug ?? CATEGORIES[0].slug;
  return (
    <>
      <PageTitle action={<div className="flex flex-wrap gap-3"><LinkImport /><Link href="/admin/projects/new/" className="btn btn-solid !min-h-11 lg:hidden"><Plus size={17} /> Add Project</Link></div>}>Projects</PageTitle>
      <ProjectList key={`${start} ${added ?? ""}`} initial={await getAllProjects()} start={start} />
    </>
  );
}