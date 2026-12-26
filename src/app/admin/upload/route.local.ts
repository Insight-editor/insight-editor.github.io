import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { publicFile } from "@/lib/content";
import { requireLocal } from "@/lib/local-only";
import { FILE_TYPES, MAX_BYTES } from "@/lib/upload-rules";

/** Copies a dropped file into public/images or public/videos. Only exists while editing on this computer. */
export async function POST(request: Request) {
  await requireLocal();
  const type = FILE_TYPES[request.headers.get("content-type") ?? ""];
  if (!type || !request.body) return Response.json({ error: "This file type isn’t accepted. Use PNG, JPG, WebP, AVIF, MP4 or WebM." }, { status: 415 });

  const name = new URL(request.url).searchParams.get("name") ?? "";
  const base = name.replace(/\.[^.]*$/, "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  let path = `/${type.folder}/${base}.${type.ext}`;
  for (let n = 2; existsSync(publicFile(path)); n++) path = `/${type.folder}/${base}-${n}.${type.ext}`;

  const file = publicFile(path);
  const temp = `${file}.${crypto.randomUUID()}.tmp`;
  mkdirSync(dirname(file), { recursive: true });
  let size = 0;
  try {
    await pipeline(
      Readable.fromWeb(request.body as ReadableStream),
      async function* (source) {
        for await (const chunk of source) {
          size += chunk.length;
          if (size > MAX_BYTES) throw new Error("too large");
          yield chunk;
        }
      },
      createWriteStream(temp),
    );
    renameSync(temp, file);
  } catch {
    rmSync(temp, { force: true });
    return size > MAX_BYTES
      ? Response.json({ error: "GitHub doesn’t accept files over 100 MB. Put this video on YouTube and use a link." }, { status: 413 })
      : Response.json({ error: "The file couldn’t be saved. Try again." }, { status: 500 });
  }
  return Response.json({ path });
}
