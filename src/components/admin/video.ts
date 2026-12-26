/** Reads something from a video in the browser. */
function withVideo<T>(src: string, work: (el: HTMLVideoElement) => Promise<T>): Promise<T> {
  const el = document.createElement("video");
  el.muted = true;
  el.preload = "auto";
  el.src = src;
  return new Promise<void>((ok, no) => { el.onloadeddata = () => ok(); el.onerror = () => no(new Error("unreadable")); }).then(() => work(el));
}

export const secondsOf = (src: string) => withVideo(src, async (el) => (Number.isFinite(el.duration) ? Math.max(1, Math.round(el.duration)) : null));

/** A still from a third of the way in, so a video never has to go without a poster. */
export const frameOf = (src: string, name: string) => withVideo(src, async (el) => {
  await new Promise<void>((ok) => { el.onseeked = () => ok(); el.currentTime = el.duration / 3; });
  const canvas = document.createElement("canvas");
  canvas.width = el.videoWidth;
  canvas.height = el.videoHeight;
  canvas.getContext("2d")!.drawImage(el, 0, 0);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.92));
  if (!blob) throw new Error("unreadable");
  return new File([blob], `${name.replace(/\.[^.]*$/, "")}-poster.jpg`, { type: "image/jpeg", lastModified: Date.now() });
});
