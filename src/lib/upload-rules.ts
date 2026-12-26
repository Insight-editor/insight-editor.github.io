export const FILE_TYPES: Record<string, { ext: string; folder: "images" | "videos" }> = {
  "image/png": { ext: "png", folder: "images" },
  "image/jpeg": { ext: "jpg", folder: "images" },
  "image/webp": { ext: "webp", folder: "images" },
  "image/avif": { ext: "avif", folder: "images" },
  "video/mp4": { ext: "mp4", folder: "videos" },
  "video/webm": { ext: "webm", folder: "videos" },
};

export const typesFor = (folder: "images" | "videos") => Object.keys(FILE_TYPES).filter((t) => FILE_TYPES[t].folder === folder);

/** GitHub refuses larger files. */
export const MAX_BYTES = 100 * 1024 * 1024;
