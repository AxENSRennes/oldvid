export interface ManifestEntry {
  id: string;
  originalPhoto: string;
  clipPath: string | null;
  durationInSeconds: number;
  model: string;
}

export const PROMPT =
  "Gentle subtle movement, natural micro-movements, soft breathing, slight swaying, nostalgic warm atmosphere";

export const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
