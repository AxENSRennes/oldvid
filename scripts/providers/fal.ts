import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { fal } from "@fal-ai/client";
import { ManifestEntry, loadPrompts } from "./types";

const CLIPS_DIR = path.resolve("assets/clips");

interface FalModelConfig {
  falId: string;
  label: string;
  durationInSeconds: number;
  buildInput: (imageUrl: string, prompt: string) => Record<string, unknown>;
  extractVideoUrl: (data: any) => string | undefined;
}

const FAL_MODELS: Record<string, FalModelConfig> = {
  "hailuo-fast": {
    falId: "fal-ai/minimax/hailuo-2.3-fast/standard/image-to-video",
    label: "hailuo-2.3-fast",
    durationInSeconds: 6,
    buildInput: (imageUrl, prompt) => ({
      prompt,
      image_url: imageUrl,
      prompt_optimizer: true,
      duration: "6",
    }),
    extractVideoUrl: (data) => data.video?.url,
  },
  "hailuo-pro": {
    falId: "fal-ai/minimax/hailuo-2.3/pro/image-to-video",
    label: "hailuo-2.3-pro",
    durationInSeconds: 5,
    buildInput: (imageUrl, prompt) => ({
      prompt,
      image_url: imageUrl,
      prompt_optimizer: true,
    }),
    extractVideoUrl: (data) => data.video?.url,
  },
  ltx2: {
    falId: "fal-ai/ltx-2-19b/image-to-video",
    label: "ltx-2-19b",
    durationInSeconds: 5,
    buildInput: (imageUrl, prompt) => ({
      prompt,
      image_url: imageUrl,
      num_frames: 121,
      video_size: "landscape_16_9",
      generate_audio: false,
      enable_prompt_expansion: true,
    }),
    extractVideoUrl: (data) => data.video?.url,
  },
};

export const FAL_MODEL_NAMES = Object.keys(FAL_MODELS);
export const DEFAULT_FAL_MODEL = "hailuo-fast";

interface PendingRequest {
  photo: string;
  id: string;
  requestId: string;
  done: boolean;
  status?: string;
}

export async function generateClipsFal(
  photos: string[],
  modelName: string = DEFAULT_FAL_MODEL
): Promise<ManifestEntry[]> {
  const model = FAL_MODELS[modelName];
  if (!model) {
    throw new Error(
      `Unknown fal model "${modelName}". Available: ${FAL_MODEL_NAMES.join(", ")}`
    );
  }

  if (!process.env.FAL_KEY) {
    throw new Error("FAL_KEY not set in .env");
  }

  fal.config({ credentials: process.env.FAL_KEY });

  const photosDir = path.resolve("assets/photos");
  const prompts = loadPrompts(photos);

  // Phase 1 — Submit all
  console.log(
    `Submitting ${photos.length} photos to fal.ai (${model.label})...\n`
  );

  const pending: PendingRequest[] = await Promise.all(
    photos.map(async (photo) => {
      const id = path.basename(photo, path.extname(photo));
      const photoPath = path.join(photosDir, photo);
      const prompt = prompts[id];

      // Upload to fal storage
      const fileBuffer = fs.readFileSync(photoPath);
      const file = new File([fileBuffer], path.basename(photoPath), {
        type: `image/${path.extname(photo).slice(1)}`,
      });
      const imageUrl = await fal.storage.upload(file);

      // Submit to queue
      const { request_id } = await fal.queue.submit(model.falId, {
        input: model.buildInput(imageUrl, prompt),
      });

      console.log(`  Submitted: ${photo} (${request_id})`);
      console.log(`    Prompt: "${prompt}"`);

      return { photo, id, requestId: request_id, done: false };
    })
  );

  // Phase 2 — Poll groupé
  console.log(`\nAll submitted. Polling for results...`);

  while (pending.some((p) => !p.done)) {
    await new Promise((resolve) => setTimeout(resolve, 5000));

    for (const p of pending) {
      if (p.done) continue;

      try {
        const status = await fal.queue.status(model.falId, {
          requestId: p.requestId,
          logs: false,
        });

        p.status = status.status;

        if (status.status === "COMPLETED") {
          p.done = true;
        } else if (
          status.status !== "IN_QUEUE" &&
          status.status !== "IN_PROGRESS"
        ) {
          p.done = true;
          p.status = "FAILED";
        }
      } catch (err) {
        console.error(`  Error polling ${p.photo}: ${err}`);
        p.done = true;
        p.status = "FAILED";
      }
    }

    const doneCount = pending.filter((p) => p.done).length;
    console.log(`  [${doneCount}/${pending.length} done] Waiting...`);
  }

  // Phase 3 — Download
  console.log(`\nDownloading clips...`);

  const manifest: ManifestEntry[] = [];

  for (const p of pending) {
    const clipFilename = `${p.id}.mp4`;
    const clipPath = path.join(CLIPS_DIR, clipFilename);

    try {
      if (p.status === "FAILED") {
        throw new Error("Queue request failed");
      }

      const result = await fal.queue.result(model.falId, {
        requestId: p.requestId,
      });

      const videoUrl = model.extractVideoUrl(result.data);
      if (!videoUrl) {
        throw new Error("No video URL in response");
      }

      const response = await fetch(videoUrl);
      if (!response.ok) {
        throw new Error(`Failed to download clip: ${response.status}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      fs.writeFileSync(clipPath, buffer);

      console.log(`  Downloaded: ${clipFilename}`);

      manifest.push({
        id: p.id,
        originalPhoto: `photos/${p.photo}`,
        clipPath: `clips/${clipFilename}`,
        durationInSeconds: model.durationInSeconds,
        model: model.label,
      });
    } catch (err) {
      console.error(`  FAILED ${p.photo}: ${err}`);
      console.error("  Will use Ken Burns fallback for this photo.\n");

      manifest.push({
        id: p.id,
        originalPhoto: `photos/${p.photo}`,
        clipPath: null,
        durationInSeconds: 4,
        model: "ken-burns-fallback",
      });
    }
  }

  return manifest;
}
