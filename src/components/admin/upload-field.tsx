"use client";

import { Upload as UploadIcon, X } from "lucide-react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { discardFile } from "@/app/admin/actions";
import { MAX_BYTES, typesFor } from "@/lib/upload-rules";

type Props = {
  id: string;
  label: string;
  kind: "image" | "video";
  /** "/images/file.jpg" or "" */
  value: string;
  /** The path already stored with the saved record; never deleted from here. */
  saved: string;
  onChange: (path: string, file?: File) => void;
  onBusy: (busy: boolean) => void;
  /** A file created by the page itself, such as a frame taken from a video. */
  incoming?: File | null;
};

const control = "flex min-h-10 items-center gap-1.5 hover:text-white";

export function UploadField({ id, label, kind, value, saved, onChange, onBusy, incoming }: Props) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [name, setName] = useState("");
  const request = useRef<XMLHttpRequest | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const types = typesFor(kind === "image" ? "images" : "videos");

  useEffect(() => () => request.current?.abort(), []);

  function send(file: File) {
    if (!types.includes(file.type)) return setError(kind === "image" ? "Choose a PNG, JPG, WebP or AVIF image." : "Choose an MP4 or WebM video. If yours is MOV or MKV, export it as MP4.");
    if (file.size > MAX_BYTES) return setError("GitHub doesn’t accept files over 100 MB. Put this video on YouTube and use a link.");
    setError("");
    setName(`${file.name}, ${(file.size / 1048576).toFixed(1)} MB`);
    setProgress(0);
    setBusy(true);
    onBusy(true);
    const xhr = new XMLHttpRequest();
    request.current = xhr;
    const end = (message = "") => { setBusy(false); onBusy(false); setError(message); };
    xhr.open("POST", `/admin/upload/?name=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("content-type", file.type);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => setProgress(e.total ? e.loaded / e.total : 0);
    xhr.onerror = () => end("Couldn’t save the file. Check that npm run dev is still running.");
    xhr.onabort = () => end();
    xhr.onload = () => {
      if (xhr.status !== 200 || !xhr.response?.path) return end(xhr.response?.error ?? "The file couldn’t be saved. Try again.");
      if (value && value !== saved) void discardFile(value);
      end();
      onChange(xhr.response.path, file);
    };
    xhr.send(file);
  }
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; });
  useEffect(() => { if (incoming) sendRef.current(incoming); }, [incoming]);

  return (
    <div>
      <input ref={input} id={id} type="file" aria-label={label} accept={types.join(",")} className="sr-only" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
      {busy ? (
        <div className="rounded-sm border border-line-strong bg-raise p-4">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="truncate">{name}</span>
            <span className="font-pixel">{Math.round(progress * 100)}%</span>
          </div>
          <div role="progressbar" aria-label={`${label} upload`} aria-valuenow={Math.round(progress * 100)} className="mt-3 h-1 bg-white/12">
            <m.div className="h-full origin-left bg-white" initial={{ scaleX: 0 }} animate={{ scaleX: progress }} transition={{ duration: 0.3, ease: "easeOut" }} />
          </div>
          <div className="mt-2 text-sm text-muted"><button type="button" className={control} onClick={() => request.current?.abort()}><X size={14} /> Cancel</button></div>
        </div>
      ) : value ? (
        <div>
          {kind === "image"
            ? <img src={value} alt={`${label} preview`} className="max-h-80 w-full rounded-sm bg-panel object-contain" />
            : <video src={value} controls playsInline preload="metadata" className="max-h-80 w-full rounded-sm bg-black" />}
          <div className="mt-1 flex gap-5 text-sm text-muted">
            <button type="button" className={control} onClick={() => input.current?.click()}>Replace</button>
            <button type="button" className={control} onClick={() => { if (value !== saved) void discardFile(value); onChange(""); }}>Remove</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) send(f); }}
          className={`flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-sm border border-dashed px-4 text-center transition-colors duration-300 ${over ? "border-white bg-white/5" : "border-[#4a4a4a] hover:border-white"}`}>
          <UploadIcon size={20} />
          <span className="text-[0.9375rem]">Drop {kind === "image" ? "an image" : "a video"} here or browse</span>
          <span className="text-[0.8125rem] text-muted">{kind === "image" ? "PNG, JPG, WebP or AVIF" : "MP4 or WebM, up to 100 MB"}</span>
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-[#ff8a80]">{error}</p>}
    </div>
  );
}
