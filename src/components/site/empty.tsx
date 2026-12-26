import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { getPicture } from "@/lib/data";
import type { Category } from "@/lib/types";
import { Reveal } from "./reveal";

/** Stands in until the first project of a category is published. */
export async function Empty({ category, fiverr }: { category: Category; fiverr: string }) {
  const picture = await getPicture(category.still);
  const shape = category.layout === "cinematic" || category.layout === "trailer" ? "sm:aspect-[2.39/1]" : "sm:aspect-[21/8]";
  return (
    <Reveal as="card">
      <div className={`media flex aspect-[4/5] items-end ${shape}`}>
        {picture && <Image src={picture.src} alt="" fill sizes="(min-width: 1560px) 1430px, 94vw" className="object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/20 to-transparent" />
        <div className="cap relative flex w-full flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-8">
          <p className="text-lg font-medium tracking-[-0.02em]">{category.empty}</p>
          <a href={fiverr} target="_blank" rel="noopener" className="btn btn-line">Ask for samples on Fiverr <ArrowUpRight size={16} className="out" /></a>
        </div>
      </div>
    </Reveal>
  );
}
