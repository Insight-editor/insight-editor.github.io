"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { useRef, useState } from "react";
import { CATEGORIES } from "@/lib/site";

type Props = { fiverr: string; email: string; formKey: string };
type Errors = Partial<Record<"name" | "email" | "message", string>>;

/**
 * A static site can't receive messages by itself, so the form uses the best channel that is set up:
 * Web3Forms if there is a key, otherwise an email draft, otherwise it copies the brief and opens Fiverr.
 */
export function InquiryForm({ fiverr, email, formKey }: Props) {
  const mode = formKey ? "send" : email ? "mail" : "copy";
  const [service, setService] = useState(CATEGORIES[0].short);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ brief: string; copied: boolean } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const check = (data: FormData): Errors => ({
    ...(!String(data.get("name")).trim() && { name: "Add your name." }),
    ...(mode === "send" && !/^\S+@\S+\.\S+$/.test(String(data.get("email")).trim()) && { email: "Add an email address like name@example.com." }),
    ...(String(data.get("message")).trim().length < 10 && { message: "Describe the project in a sentence or two." }),
  });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const found = check(data);
    setErrors(found);
    setFailed("");
    const first = Object.keys(found)[0];
    if (first) return (e.currentTarget.elements.namedItem(first) as HTMLElement).focus();

    const [name, message] = [String(data.get("name")).trim(), String(data.get("message")).trim()];
    const brief = `Hi, I'm ${name}.\n\nService: ${service}\n\n${message}`;
    if (mode === "send") {
      if (data.get("website")) return; // Only bots fill in the hidden field.
      setBusy(true);
      try {
        const res = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ access_key: formKey, subject: `Project inquiry: ${service}`, from_name: name, name, email: String(data.get("email")).trim(), service, message }),
        });
        const reply = (await res.json()) as { success?: boolean };
        if (!res.ok || !reply.success) throw new Error("refused");
        setDone({ brief, copied: false });
      } catch {
        setFailed("Your message wasn’t sent. Try again in a moment, or contact me on Fiverr.");
      } finally {
        setBusy(false);
      }
    } else if (mode === "mail") {
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Project inquiry: ${service}`)}&body=${encodeURIComponent(brief)}`;
      setDone({ brief, copied: false });
    } else {
      const copied = await navigator.clipboard.writeText(brief).then(() => true, () => false);
      setDone({ brief, copied });
      if (copied) window.open(fiverr, "_blank", "noopener");
    }
  }

  if (done) {
    const [title, text] =
      mode === "send" ? ["Message sent.", "Thanks. Your brief is in my inbox."]
      : mode === "mail" ? ["Your email draft is open.", "Press send in your email app. If nothing opened, copy the brief below."]
      : done.copied ? ["Brief copied.", "Fiverr is open in a new tab. Paste your brief into a message there."]
      : ["Your brief is ready.", "Copy it, then paste it into a message on Fiverr."];
    return (
      <div role="status" className="form-done">
        <span aria-hidden className="grid size-12 place-items-center rounded-sm bg-white text-ink"><Check size={22} /></span>
        <h2 className="mt-6 text-3xl font-semibold tracking-[-0.035em]">{title}</h2>
        <p className="mt-2 text-muted">{text}</p>
        {mode !== "send" && <textarea readOnly aria-label="Your brief" rows={7} value={done.brief} onFocus={(e) => e.target.select()} className="field mt-6" />}
        <div className="mt-6 flex flex-wrap gap-3">
          {mode === "copy" && <a href={fiverr} target="_blank" rel="noopener" className="btn btn-solid">Open Fiverr <ArrowUpRight size={16} className="out" /></a>}
          <button type="button" className="btn btn-line" onClick={() => setDone(null)}>Write another</button>
        </div>
      </div>
    );
  }

  const field = (id: keyof Errors) => ({
    id, name: id, "aria-invalid": Boolean(errors[id]), "aria-describedby": errors[id] ? `${id}-error` : undefined,
    onInput: () => errors[id] && setErrors((prev) => ({ ...prev, [id]: undefined })),
  });
  const problem = (id: keyof Errors) => <p id={`${id}-error`} role={errors[id] ? "alert" : undefined} className={`field-error ${errors[id] ? "is-on" : ""}`}><span>{errors[id]}</span></p>;

  return (
    <form ref={form} noValidate onSubmit={submit}>
      <fieldset>
        <legend className="label">What do you need?</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <label key={c.slug} className={`chip ${service === c.short ? "is-on" : ""}`}>
              <input type="radio" name="service" value={c.short} className="sr-only" checked={service === c.short} onChange={() => setService(c.short)} />{c.short}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={`mt-7 grid gap-x-5 ${mode === "send" ? "sm:grid-cols-2" : ""}`}>
        <div><label className="label" htmlFor="name">Your name</label><input {...field("name")} autoComplete="name" maxLength={80} className="field" />{problem("name")}</div>
        {mode === "send" && <div><label className="label" htmlFor="email">Your email</label><input {...field("email")} type="email" autoComplete="email" maxLength={120} className="field" />{problem("email")}</div>}
      </div>
      <div className="mt-2">
        <label className="label" htmlFor="message">Your project</label>
        <textarea {...field("message")} rows={6} maxLength={1500} placeholder="The world or server, the style you want, the length and your deadline." className="field" />
        {problem("message")}
      </div>
      {mode === "send" && <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />}
      <button className="btn btn-solid mt-3 !min-h-14 w-full disabled:opacity-60" disabled={busy}>
        {mode === "send" ? (busy ? "Sending…" : "Send inquiry") : mode === "mail" ? "Open email draft" : "Copy brief and open Fiverr"} {mode === "copy" && <ArrowUpRight size={17} className="out" />}
      </button>
      {failed && <p role="alert" className="mt-4 text-sm text-[#ff8a80]">{failed}</p>}
      {mode === "copy" && <p className="hint">This copies your brief so you can paste it into a Fiverr message. Nothing is sent from this page.</p>}
      {mode === "mail" && <p className="hint">This opens your email app with the message filled in.</p>}
    </form>
  );
}
