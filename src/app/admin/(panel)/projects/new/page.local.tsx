import { ProjectForm } from "@/components/admin/project-form";
import { CATEGORIES, categoryBySlug } from "@/lib/site";

export default async function NewProject({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  return <ProjectForm project={null} category={categoryBySlug((await searchParams).category ?? "")?.slug ?? CATEGORIES[0].slug} />;
}