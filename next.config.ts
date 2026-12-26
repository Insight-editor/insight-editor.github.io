import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default (phase: string): NextConfig => {
  const editing = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    // The published site is plain files. The admin (*.local.tsx) needs a server to save things,
    // so it only exists while "npm run dev" runs on your computer and is never published.
    output: editing ? undefined : "export",
    pageExtensions: editing ? ["local.tsx", "local.ts", "tsx", "ts"] : ["tsx", "ts"],
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
    trailingSlash: true,
    devIndicators: false,
    images: {
      loader: "custom",
      loaderFile: "./src/lib/image-loader.ts",
      // The same widths as in src/lib/content.ts.
      imageSizes: [320],
      deviceSizes: [640, 960, 1440, 1920],
    },
  };
};
