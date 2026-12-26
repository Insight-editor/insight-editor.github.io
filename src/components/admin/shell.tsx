"use client";

import { ExternalLink, FolderInput, Layers, LayoutGrid, PackageCheck, Plus, UserRound } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EASE, Motion } from "@/components/motion";
import { BRAND, cleanPath } from "@/lib/site";
import { PublishStatus } from "./publish-status";

const LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutGrid },
  { href: "/admin/projects", label: "Projects", icon: Layers },
  { href: "/admin/import", label: "Import from this PC", icon: FolderInput },
  { href: "/admin/orders", label: "Fiverr orders", icon: PackageCheck },
  { href: "/admin/settings", label: "Site details", icon: UserRound },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const path = cleanPath(usePathname());
  const on = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  return (
    <Motion>
      <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
        <aside className="z-30 border-line bg-raise max-lg:sticky max-lg:top-0 max-lg:border-b lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r">
          <div className="flex h-14 items-center justify-between px-5 lg:h-20">
            <Link href="/admin" className="font-pixel text-xl leading-none">{BRAND}</Link>
            <a href="/" target="_blank" className="-mr-3 grid size-11 place-items-center text-muted lg:hidden" aria-label="View website"><ExternalLink size={18} /></a>
          </div>
          <div className="hidden px-4 pb-5 lg:block"><Link href="/admin/projects/new" className="btn btn-solid w-full !min-h-11"><Plus size={17} /> Add Project</Link></div>
          <nav aria-label="Admin" className="flex px-2 max-lg:overflow-x-auto lg:flex-col lg:gap-0.5">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={`relative flex min-h-11 items-center gap-3 whitespace-nowrap px-3 text-[0.9375rem] transition-colors duration-200 ${on(href) ? "text-white" : "text-muted hover:text-white"}`}>
                {on(href) && <m.span layoutId="admin-nav" transition={{ duration: 0.45, ease: EASE }} className="absolute inset-0 rounded-sm bg-white/8" />}
                <Icon size={17} className="relative" /> <span className="relative">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="mt-auto hidden space-y-1 border-t border-line p-4 text-sm text-muted lg:block">
            <a href="/" target="_blank" className="flex min-h-9 items-center gap-2.5 hover:text-white"><ExternalLink size={15} /> View website</a>
            <PublishStatus />
          </div>
        </aside>
        <main className="min-w-0 px-5 py-8 md:px-10 lg:py-12"><div className="-mx-5 -mt-8 mb-8 border-b border-line md:-mx-10 lg:hidden"><PublishStatus /></div><div key={path} className="page-in mx-auto max-w-6xl">{children}</div></main>
      </div>
    </Motion>
  );
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 md:mb-10">
      <h1 className="text-3xl font-semibold tracking-[-0.035em] md:text-4xl">{children}</h1>
      {action}
    </div>
  );
}
