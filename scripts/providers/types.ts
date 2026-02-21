import * as fs from "fs";
import * as path from "path";

export interface ManifestEntry {
  id: string;
  originalPhoto: string;
  clipPath: string | null;
  durationInSeconds: number;
  model: string;
}

export const DEFAULT_PROMPT =
  "Gentle subtle movement, natural micro-movements, soft breathing, slight swaying, nostalgic warm atmosphere";

export const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const PROMPTS_PATH = path.resolve("assets/prompts.json");

export function loadPrompts(photos: string[]): Record<string, string> {
  let custom: Record<string, string> = {};

  if (fs.existsSync(PROMPTS_PATH)) {
    custom = JSON.parse(fs.readFileSync(PROMPTS_PATH, "utf-8"));
    console.log(`Loaded ${Object.keys(custom).length} custom prompts from prompts.json`);
  } else {
    console.log("No prompts.json found — using default prompt for all photos");
  }

  const result: Record<string, string> = {};
  for (const photo of photos) {
    const id = path.basename(photo, path.extname(photo));
    result[id] = custom[id] ?? DEFAULT_PROMPT;
  }
  return result;
}
