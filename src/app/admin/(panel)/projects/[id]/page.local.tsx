import { notFound } from "next/navigation";
import { ProjectForm } from "@/components/admin/project-form";
import { getAllProjects } from "@/lib/data";

export default async function EditProject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = (await getAllProjects()).find((p) => p.id === id);
  if (!project) notFound();
  return <ProjectForm project={project} category={project.category} />;
}