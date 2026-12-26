import { Orders, type OrderRow } from "@/components/admin/orders";
import { PageTitle } from "@/components/admin/shell";
import { getAllProjects } from "@/lib/data";
import { readOrders } from "@/lib/orders";

export default async function FiverrOrders() {
  const projects = await getAllProjects();
  const rows = readOrders().map((o): OrderRow => {
    // Once an order is a project, edits made under Projects count.
    const p = projects.find((x) => x.id === o.project);
    if (!p) return { ...o, project: undefined, picture: null, status: "Registered" };
    const { title, category, format, description, video, thumbnail, featured, duration, date, picture } = p;
    return { ...o, title, category, format, description, video, thumbnail, featured, duration, date, picture, status: p.published === false ? "Draft" : "Published" };
  });
  return (
    <>
      <PageTitle>Fiverr Order Import</PageTitle>
      <Orders rows={rows} />
      <details className="mt-14 max-w-3xl border-t border-line pt-5 text-[0.9375rem] text-muted">
        <summary className="text-white">Why can’t the video be fetched from Fiverr by itself?</summary>
        <p className="mt-3 leading-relaxed">Deliveries are only visible to you and the client after signing in. Fiverr has an official API, but it only works for apps Fiverr has approved. You can <a href="https://www.fiverr.com/docs" target="_blank" rel="noopener noreferrer" className="link text-white">read about access</a> and apply. If they approve you, this page can be connected to it. Reading the site with your password or cookies could cost you your account, so this page doesn’t do that.</p>
      </details>
    </>
  );
}
