import "server-only";
import { headers } from "next/headers";

const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/** The admin edits files in this folder, so it answers only to a browser on this computer. */
export async function requireLocal() {
  const h = await headers();
  const origin = h.get("origin");
  const ok = process.env.NODE_ENV === "development" && LOCAL.test(h.get("host") ?? "") && (!origin || LOCAL.test(origin.replace(/^http:\/\//, "")));
  if (!ok) throw new Error("The admin only works on this computer, through npm run dev.");
}
