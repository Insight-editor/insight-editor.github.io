import "server-only";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const BLOCK = 4 * 1048576;

/**
 * Lets FFmpeg jump around in a Google Drive file. Drive counts every open-ended request as a download of the whole
 * file and blocks the file after too many, so it is fetched in blocks here, each of them once, and FFmpeg reads those.
 */
export async function withDrive<T>(url: string, signal: AbortSignal, work: (local: string) => Promise<T>): Promise<T> {
  const blocks = new Map<number, Promise<Buffer>>();
  let size = 0;
  let problem: Error | undefined;
  const load = (n: number) => {
    let block = blocks.get(n);
    if (!block) blocks.set(n, block = (async () => {
      for (let attempt = 1; ; attempt++) {
        const res = await fetch(url, { headers: { range: `bytes=${n * BLOCK}-${(n + 1) * BLOCK - 1}` }, signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) });
        // Anything but a piece of the file is a page that explains why not.
        if (res.status === 206) {
          size = Number(res.headers.get("content-range")?.split("/")[1]);
          return Buffer.from(await res.arrayBuffer());
        }
        const page = await res.text();
        if (attempt === 3) throw new Error(/quota/i.test(page) ? "Google Drive has paused downloads of this file for some hours, because it was opened too often." : "Google Drive didn’t hand out the file. Is it shared with anyone who has the link?");
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    })());
    return block;
  };
  const server = createServer(async (req, res) => {
    try {
      const [, from = "0", to = ""] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "") ?? [];
      const start = Number(from);
      const end = Math.min(to ? Number(to) : Infinity, size - 1);
      if (start > end) return void res.writeHead(416, { "content-range": `bytes */${size}` }).end();
      res.writeHead(req.headers.range ? 206 : 200, { "content-type": "video/mp4", "accept-ranges": "bytes", "content-length": end - start + 1, ...(req.headers.range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}) });
      for (let at = start; at <= end && !res.destroyed;) {
        const n = Math.floor(at / BLOCK);
        const part = (await load(n)).subarray(at - n * BLOCK, Math.min(BLOCK, end + 1 - n * BLOCK));
        if (!part.length) throw new Error("Google Drive stopped in the middle of the file.");
        at += part.length;
        // Waits until FFmpeg has taken this part, so nothing is fetched that it doesn't read.
        if (!res.write(part)) await new Promise<void>((r) => { res.once("drain", r); res.once("close", r); });
      }
      res.end();
    } catch (e) {
      problem ??= e as Error;
      res.destroy();
    }
  });
  try {
    await load(0);
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    return await work(`http://127.0.0.1:${(server.address() as AddressInfo).port}/video.mp4`);
  } catch (e) {
    throw problem ?? e;
  } finally {
    server.close();
    server.closeAllConnections();
  }
}