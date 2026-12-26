"use client";

import { ArrowUpRight, Check, CloudOff, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { getPublishState, retryPublish } from "@/app/admin/actions";
import type { PublishState } from "@/lib/publish";

const TEXT: Record<PublishState["step"], string> = {
  off: "Not connected to GitHub. Changes stay on this computer.",
  idle: "Your live site is up to date.",
  waiting: "Change saved. Uploading in a moment…",
  uploading: "Uploading to GitHub…",
  building: "GitHub is updating your site. This takes about 2 minutes.",
  live: "Your live site is up to date.",
  failed: "The live site wasn’t updated.",
};

/** What is happening between this dashboard and the live website. */
export function PublishStatus() {
  const [state, setState] = useState<PublishState | null>(null);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      if (!document.hidden) {
        const next = await getPublishState().catch(() => null);
        if (stopped) return;
        if (next) setState(next);
      }
      timer = setTimeout(look, 2500);
    };
    void look();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);
  if (!state) return null;
  const busy = state.step === "waiting" || state.step === "uploading" || state.step === "building";
  const Icon = state.step === "off" ? CloudOff : state.step === "failed" ? TriangleAlert : busy ? LoaderCircle : Check;
  return (
    <div className="border-line px-5 py-3 text-[0.8125rem] leading-relaxed text-muted max-lg:border-t lg:p-0 lg:pt-1">
      <div role="status" className={`flex items-start gap-2.5 ${state.step === "failed" ? "text-[#ff8a80]" : busy ? "text-white" : ""}`}>
        <Icon size={15} className={`mt-[3px] shrink-0 ${busy ? "animate-spin" : ""}`} />
        <span>{TEXT[state.step]}{state.error && <span className="mt-1 block text-[#d0d0d0]">{state.error}</span>}</span>
      </div>
      {(state.step === "failed" || state.site) && (
        <div className="mt-1 flex flex-wrap gap-x-4 pl-[1.6rem]">
          {state.step === "failed" && <button type="button" className="min-h-9 text-white" onClick={() => void retryPublish()}><span className="link">Try again</span></button>}
          {state.step === "failed" && state.details && <a href={state.details} target="_blank" rel="noopener noreferrer" className="flex min-h-9 items-center text-white"><span className="link">See details</span></a>}
          {state.site && <a href={state.site} target="_blank" rel="noopener" className="flex min-h-9 items-center gap-1 text-white"><span className="link">Open live site</span> <ArrowUpRight size={13} /></a>}
        </div>
      )}
    </div>
  );
}
