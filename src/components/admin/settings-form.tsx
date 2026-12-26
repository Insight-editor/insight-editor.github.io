"use client";

import { useState, useTransition, type InputHTMLAttributes } from "react";
import { saveSettings } from "@/app/admin/actions";
import type { SiteDetails } from "@/lib/types";
import { UploadField } from "./upload-field";

export function SettingsForm({ initial }: { initial: SiteDetails }) {
  const [v, setV] = useState(initial);
  const [stored, setStored] = useState(initial);
  const [busy, setBusy] = useState({ avatar: false, hero: false });
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, start] = useTransition();
  const uploading = busy.avatar || busy.hero;
  const set = (patch: Partial<SiteDetails>) => { setV((p) => ({ ...p, ...patch })); setNote(null); };

  const input = (key: keyof SiteDetails, label: string, hint = "", props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} className="field" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
  const area = (key: "bio" | "approach", label: string, rows: number, hint = "") => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <textarea id={key} rows={rows} className="field" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const res = await saveSettings(v).catch(() => ({ ok: false as const, error: "Couldn’t save. Check that npm run dev is still running." }));
        if (res.ok) setStored(v);
        setNote(res.ok ? { ok: true, text: "Saved. The live site follows in a few minutes." } : { ok: false, text: res.error });
      });
    }}>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="space-y-7">
          {input("display_name", "Name", "", { maxLength: 60 })}
          {input("headline", "Headline", "", { maxLength: 120 })}
          {area("bio", "About me", 10, "The first sentence is shown large.")}
          {area("approach", "How I work", 4)}
          {input("fiverr_url", "Fiverr link", "", { type: "url" })}
          {input("youtube_url", "YouTube link (optional)", "", { type: "url" })}
          {input("discord_url", "Discord link (optional)", "", { type: "url" })}
          {input("x_url", "X link (optional)", "", { type: "url" })}
          {input("instagram_url", "Instagram link (optional)", "", { type: "url" })}
        </div>
        <div className="space-y-9">
          <div className="space-y-7">
            {input("email", "Public email (optional)", "Anyone can read this on your Contact page. Leave it empty to use Fiverr only.", { type: "email" })}
            {input("web3forms_key", "Web3Forms access key (optional)", "Makes the contact form send straight to your inbox. Get a free key at web3forms.com. It is meant to be public, so it is safe here.", { autoComplete: "off" })}
          </div>
          <div>
            <span className="label">Profile image or Minecraft skin render</span>
            <UploadField id="avatar" label="Profile image" kind="image" value={v.avatar} saved={stored.avatar} onChange={(p) => set({ avatar: p })} onBusy={(b) => setBusy((s) => ({ ...s, avatar: b }))} />
            <p className="hint">Shown in About, cropped to a 4:5 portrait. A transparent PNG sits on top of the block world.</p>
          </div>
          <div>
            <span className="label">Hero background video (optional)</span>
            <UploadField id="hero" label="Hero background video" kind="video" value={v.hero_video} saved={stored.hero_video} onChange={(p) => set({ hero_video: p })} onBusy={(b) => setBusy((s) => ({ ...s, hero: b }))} />
            <p className="hint">Replaces the animated block world. Plays muted on a loop, so keep it short and under 10 MB.</p>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 z-10 mt-12 flex flex-wrap items-center gap-4 border-t border-line-strong bg-ink py-4">
        <button className="btn btn-solid disabled:opacity-50" disabled={saving || uploading}>{saving ? "Saving…" : uploading ? "Adding file…" : "Save changes"}</button>
        <p aria-live="polite" className={`text-sm ${note && !note.ok ? "text-[#ff8a80]" : ""}`}>{note?.text}</p>
      </div>
    </form>
  );
}
