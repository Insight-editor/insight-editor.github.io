import "server-only";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir, setPriority } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, parse } from "node:path";
import { publicFile } from "./content";
import { withDrive } from "./drive";

export const VIDEO = /\.(mp4|mov|mkv|webm|m4v|avi)$/i;
const MB = 1048576;
/** GitHub's limits are 100 MB per file and 1 GB per site; these leave some room. */
const FILE_LIMIT = 95 * MB;
export const SITE_LIMIT = 950 * MB;

/** Finds FFmpeg on the PATH, or where winget puts it (a terminal opened before the installation doesn't know that place yet). */
function tool(name: "ffmpeg" | "ffprobe") {
  const winget = join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet");
  const inside = (dir: string, start: RegExp) => (existsSync(dir) ? readdirSync(dir).filter((f) => start.test(f)).map((f) => join(dir, f)) : []);
  const packages = inside(join(winget, "Packages"), /^Gyan\.FFmpeg/).flatMap((p) => inside(p, /^ffmpeg/)).map((p) => join(p, "bin"));
  const folders = [...(process.env.PATH ?? "").split(delimiter), join(winget, "Links"), ...packages];
  for (const dir of folders) for (const file of [`${name}.exe`, name]) if (dir && existsSync(join(dir, file))) return join(dir, file);
  throw new Error("FFmpeg isn’t installed. Run: winget install Gyan.FFmpeg");
}
export const hasConverter = () => { try { return Boolean(tool("ffmpeg") && tool("ffprobe")); } catch { return false; } };

function run(name: "ffmpeg" | "ffprobe", args: string[], signal?: AbortSignal, onLine?: (line: string) => void): Promise<Buffer> {
  return new Promise((ok, no) => {
    const p = spawn(tool(name), args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], signal });
    // Stay out of the way of whatever else is running.
    if (p.pid) try { setPriority(p.pid, 10); } catch { /* not important */ }
    const out: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (d: Buffer) => (onLine ? d.toString().split("\n").forEach(onLine) : out.push(d)));
    p.stderr.on("data", (d: Buffer) => { err = (err + d).slice(-2000); });
    // A stopped process still holds its file for a moment, so only a failed start ends here; the rest waits for "close".
    p.on("error", (e) => { if (!p.pid) no(e); });
    p.on("close", (code) => (code === 0 ? ok(Buffer.concat(out)) : no(new Error(signal?.aborted ? "Cancelled." : err.trim().split("\n").pop() || "The video couldn’t be read."))));
  });
}

export type Folder = { path: string; up: string | null; folders: { name: string; path: string }[]; videos: { name: string; path: string; size: number; at: number }[] };

/** What is inside a folder: only its subfolders and videos. An empty path lists the usual places and the drives. */
export function look(path: string): Folder {
  if (!path) {
    const home = homedir();
    const usual = ["Videos", "Downloads", "Desktop", "Documents"].map((name) => ({ name, path: join(home, name) }));
    const drives = process.platform === "win32" ? [..."CDEFGHIJKLMNOPQRSTUVWXYZ"].map((d) => ({ name: `Drive ${d}:`, path: `${d}:\\` })) : [{ name: "Computer", path: "/" }];
    return { path: "", up: null, folders: [...usual, ...drives].filter((f) => existsSync(f.path)), videos: [] };
  }
  if (!isAbsolute(path) || !existsSync(path)) throw new Error("There’s no folder at this address. Copy it from the bar at the top of File Explorer.");
  // A pasted address of a file means its folder.
  const dir = statSync(path).isDirectory() ? path : dirname(path);
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    throw new Error("Windows doesn’t allow opening this folder.");
  }
  const by = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en", { numeric: true });
  return {
    path: dir,
    up: parse(dir).root === dir ? "" : dirname(dir),
    folders: entries.filter((e) => e.isDirectory() && !/^[.$]|^(System Volume Information|node_modules)$/.test(e.name)).map((e) => ({ name: e.name, path: join(dir, e.name) })).sort(by),
    videos: entries.filter((e) => e.isFile() && VIDEO.test(e.name)).flatMap((e) => {
      try { const st = statSync(join(dir, e.name)); return [{ name: e.name, path: join(dir, e.name), size: st.size, at: st.mtimeMs }]; } catch { return []; }
    }).sort((a, b) => b.at - a.at),
  };
}

type Probe = { seconds: number; codec: string; pixels: string; audio: string; width: number; height: number; size: number };

async function probe(path: string): Promise<Probe> {
  const text = await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", path]).catch(() => { throw new Error("This file is damaged or isn’t a video."); });
  const info = JSON.parse(text.toString()) as {
    format: { duration?: string; size?: string }; streams: { codec_type: string; codec_name: string; pix_fmt?: string; width?: number; height?: number; disposition?: { attached_pic?: number } }[];
  };
  const video = info.streams.find((x) => x.codec_type === "video" && !x.disposition?.attached_pic);
  const seconds = Number(info.format.duration);
  if (!video || !(seconds > 0)) throw new Error("There’s no readable video in this file.");
  return { seconds, codec: video.codec_name, pixels: video.pix_fmt ?? "", audio: info.streams.find((x) => x.codec_type === "audio")?.codec_name ?? "", width: video.width ?? 0, height: video.height ?? 0, size: Number(info.format.size) };
}

/** One small still for the list, and the length. */
export async function peek(path: string): Promise<{ seconds: number; still: string }> {
  if (!isAbsolute(path) || !VIDEO.test(path) || !existsSync(path)) throw new Error("This file is gone.");
  const { seconds } = await probe(path);
  const still = await run("ffmpeg", ["-v", "error", "-ss", String(seconds / 3), "-i", path, "-frames:v", "1", "-vf", "scale=240:-2", "-f", "image2pipe", "-c:v", "mjpeg", "-q:v", "6", "pipe:1"]);
  return { seconds, still: `data:image/jpeg;base64,${still.toString("base64")}` };
}

/** Four short scenes from across the video, small, so a visitor sees what it's like within a moment. The sound is one unbroken piece. Tells whether the video is silent. */
export async function clip(source: string, path: string): Promise<{ silent: boolean }> {
  const signal = AbortSignal.timeout(5 * 60_000);
  return source.startsWith("https://drive.") ? withDrive(source, signal, (local) => cut(local, path, signal)) : cut(source, path, signal);
}

async function cut(source: string, path: string, signal: AbortSignal) {
  const { seconds, audio } = await probe(source);
  const part = 2.2;
  const starts = seconds < 12 ? [0] : [0.12, 0.34, 0.56, 0.78].map((x) => x * seconds);
  const length = seconds < 12 ? Math.min(8, seconds) : part;
  const temp = `${publicFile(path)}.${crypto.randomUUID()}.tmp`;
  mkdirSync(publicFile("/videos"), { recursive: true });
  const shape = "scale='if(gt(iw,ih),trunc(min(1280,iw)/2)*2,-2)':'if(gt(iw,ih),-2,trunc(min(1080,ih)/2)*2)',fps=30,setsar=1,format=yuv420p";
  const graph = `${starts.map((_, i) => `[${i}:v:0]${shape}[v${i}]`).join(";")};${starts.map((_, i) => `[v${i}]`).join("")}concat=n=${starts.length}:v=1[v]`;
  // One more input, only for the sound, from the second scene on. Every clip ends up about equally loud, with soft ends.
  const total = length * starts.length;
  const heard = audio ? `;[${starts.length}:a:0]loudnorm=I=-18:TP=-2,aresample=48000,afade=t=in:d=0.25,afade=t=out:st=${(total - 0.4).toFixed(2)}:d=0.4[a];${[...starts, 0].map((_, i) => `[${i}:a:0]aresample=8000,aformat=sample_fmts=s16:channel_layouts=mono[q${i}]`).join(";")};${[...starts, 0].map((_, i) => `[q${i}]`).join("")}concat=n=${starts.length + 1}:v=0:a=1[q]` : "";
  const inputs = [...starts.map((at) => [at, length]), ...(audio ? [[starts[1] ?? 0, total]] : [])];
  try {
    // From Google Drive, only these seconds are read, not the whole file.
    const samples = await run("ffmpeg", ["-v", "error", "-y", ...inputs.flatMap(([at, long]) => ["-ss", at.toFixed(2), "-t", long.toFixed(2), "-i", source]), "-filter_complex", graph + heard, "-map", "[v]", ...(audio ? ["-map", "[a]", "-c:a", "aac", "-b:a", "128k", "-ac", "2"] : []), "-map_metadata", "-1",
      "-c:v", "libx264", "-preset", "medium", "-crf", "27", "-maxrate", "2200k", "-bufsize", "4400k", "-g", "60", "-movflags", "+faststart", "-f", "mp4", temp, ...(audio ? ["-map", "[q]", "-f", "s16le", "pipe:1"] : [])], signal);
    renameSync(temp, publicFile(path));
    // The same parts once more as plain numbers: nothing above -60 dB anywhere means there is nothing to hear.
    let peak = 0;
    for (let i = 0; i + 1 < samples.length; i += 2) peak = Math.max(peak, Math.abs(samples.readInt16LE(i)));
    return { silent: peak < 33 };
  } catch (e) {
    rmSync(temp, { force: true });
    throw e;
  }
}

export function videosSize() {
  const dir = publicFile("/videos");
  return existsSync(dir) ? readdirSync(dir).reduce((sum, f) => sum + statSync(join(dir, f)).size, 0) : 0;
}

function freeName(path: string) {
  const base = basename(path).replace(/\.[^.]*$/, "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "video";
  for (let n = 1; ; n++) {
    const name = n > 1 ? `${base}-${n}` : base;
    if (!existsSync(publicFile(`/videos/${name}.mp4`)) && !existsSync(publicFile(`/images/${name}-poster.jpg`))) return name;
  }
}

/** Makes a copy that is small enough for GitHub and plays in every browser, at up to 1080p, plus a poster. The original is only read. */
export async function shrink(path: string, signal: AbortSignal, onProgress: (part: number) => void) {
  const v = await probe(path);
  const audio = 160_000;
  // As good as 8 Mbit/s, or whatever still fits into one file. Below 2.2 Mbit/s Minecraft turns to mush.
  const rate = Math.min(8_000_000, (FILE_LIMIT * 0.93 * 8) / v.seconds - audio);
  if (rate < 2_200_000) throw new Error("Too long to look good within GitHub’s 100 MB limit. Upload it to Google Drive and import the link.");
  if (videosSize() > SITE_LIMIT) throw new Error("The videos already fill GitHub’s 1 GB. Upload this one to Google Drive and import the link.");

  const name = freeName(path);
  const video = `/videos/${name}.mp4`, poster = `/images/${name}-poster.jpg`;
  const temp = `${publicFile(video)}.${crypto.randomUUID()}.tmp`;
  for (const d of ["/videos", "/images"]) mkdirSync(publicFile(d), { recursive: true });
  const encode = (codec: string[]) => run("ffmpeg", ["-v", "error", "-y", "-i", path, "-map", "0:v:0", "-map", "0:a:0?", "-sn", "-dn", "-map_metadata", "-1", ...codec, "-movflags", "+faststart", "-f", "mp4", "-progress", "pipe:1", temp], signal, (line) => {
    const at = /^out_time_us=(\d+)/.exec(line)?.[1];
    if (at) onProgress(Math.min(0.99, Number(at) / 1e6 / v.seconds));
  });
  const fit = "scale='if(gt(iw,ih),trunc(min(1920,iw)/2)*2,-2)':'if(gt(iw,ih),-2,trunc(min(1920,ih)/2)*2)',format=yuv420p";
  const limits = ["-maxrate", String(Math.round(rate)), "-bufsize", String(Math.round(rate * 2)), "-fpsmax", "60", "-c:a", "aac", "-b:a", String(audio), "-ac", "2"];
  const fine = v.codec === "h264" && v.pixels === "yuv420p" && (!v.audio || v.audio === "aac") && Math.max(v.width, v.height) <= 1920 && v.size < FILE_LIMIT && (v.size * 8) / v.seconds < 9_500_000;
  try {
    if (fine) await encode(["-c", "copy"]);
    else {
      // The graphics card is several times faster; not every computer has one that can.
      await encode(["-vf", fit, "-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", "23", "-b:v", "0", ...limits]).catch((e) => {
        if (signal.aborted) throw e;
        onProgress(0);
        return encode(["-vf", fit, "-c:v", "libx264", "-preset", "fast", "-crf", "22", ...limits]);
      });
    }
    if (statSync(temp).size > 100_000_000) throw new Error("The smaller copy is still over 100 MB. Upload this one to Google Drive and import the link.");
    await run("ffmpeg", ["-v", "error", "-y", "-ss", String(v.seconds / 3), "-i", temp, "-frames:v", "1", "-q:v", "2", publicFile(poster)], signal);
    renameSync(temp, publicFile(video));
    return { video, thumbnail: poster, seconds: Math.max(1, Math.round(v.seconds)), before: v.size, after: statSync(publicFile(video)).size };
  } catch (e) {
    rmSync(temp, { force: true });
    rmSync(publicFile(poster), { force: true });
    throw e;
  }
}
