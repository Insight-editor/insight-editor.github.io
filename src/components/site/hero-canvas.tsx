"use client";

import { useEffect, useRef, useState } from "react";

export function HeroCanvas({ video }: { video: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (videoReady) return;
    const el = canvas.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: ReturnType<typeof import("@/lib/voxel-scene").createVoxelScene> = null;
    let frame = 0, visible = true, stopped = false, clock = 12, last = 0;

    const tick = (now: number) => {
      // Clock only advances while drawing, so returning to the tab never jumps.
      clock += Math.min(0.05, (now - last) / 1000);
      last = now;
      scene?.draw(clock);
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (!scene) return;
      scene.resize();
      scene.draw(clock);
      if (visible && !document.hidden && !still.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); });
    const ro = new ResizeObserver(update);

    // Building the world takes one long frame, so it waits until the headline has settled.
    const settled = new Promise((r) => setTimeout(r, still.matches ? 0 : 700));
    Promise.all([import("@/lib/voxel-scene"), settled]).then(([{ createVoxelScene }]) => {
      if (stopped) return;
      try {
        scene = createVoxelScene(el);
      } catch (e) {
        console.warn("Hero scene unavailable", e);
      }
      if (!scene) return;
      update();
      setReady(true);
      io.observe(el);
      ro.observe(el);
      document.addEventListener("visibilitychange", update);
      still.addEventListener("change", update);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", update);
      still.removeEventListener("change", update);
    };
  }, [videoReady]);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full transition-opacity duration-[1600ms] ${ready && !videoReady ? "opacity-100" : "opacity-0"}`} />
      {video && (
        <video src={video} muted loop autoPlay playsInline preload="auto" onPlaying={() => setVideoReady(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1600ms] motion-reduce:hidden ${videoReady ? "opacity-70" : "opacity-0"}`} />
      )}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/70 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink via-ink/55 to-transparent" />
    </div>
  );
}