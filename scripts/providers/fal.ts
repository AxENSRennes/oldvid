import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { fal } from "@fal-ai/client";
import { ManifestEntry, PROMPT } from "./types";

const CLIPS_DIR = path.resolve("assets/clips");

interface PendingRequest {
  photo: string;
  id: string;
  requestId: string;
  done: boolean;
  status?: string;
}

export async function generateClipsFal(
  photos: string[]
): Promise<ManifestEntry[]> {
  if (!process.env.FAL_KEY) {
    throw new Error("FAL_KEY not set in .env");
  }

  fal.config({ credentials: process.env.FAL_KEY });

  const photosDir = path.resolve("assets/photos");

  // Phase 1 — Submit all
  console.log(`Submitting ${photos.length} photos to fal.ai...\n`);

  const pending: PendingRequest[] = await Promise.all(
    photos.map(async (photo) => {
      const id = path.basename(photo, path.extname(photo));
      const photoPath = path.join(photosDir, photo);

      // Upload to fal storage
      const fileBuffer = fs.readFileSync(photoPath);
      const file = new File([fileBuffer], path.basename(photoPath), {
        type: `image/${path.extname(photo).slice(1)}`,
      });
      const imageUrl = await fal.storage.upload(file);

      // Submit to queue
      const { request_id } = await fal.queue.submit(
        "fal-ai/minimax-video/image-to-video",
        {
          input: {
            prompt: PROMPT,
            image_url: imageUrl,
          },
        }
      );

      console.log(`  Submitted: ${photo} (${request_id})`);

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
        const status = await fal.queue.status(
          "fal-ai/minimax-video/image-to-video",
          {
            requestId: p.requestId,
            logs: false,
          }
        );

        p.status = status.status;

        if (status.status === "COMPLETED") {
          p.done = true;
        } else if (
          status.status !== "IN_QUEUE" &&
          status.status !== "IN_PROGRESS"
        ) {
          // Unknown terminal status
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

      const result = await fal.queue.result(
        "fal-ai/minimax-video/image-to-video",
        {
          requestId: p.requestId,
        }
      );

      const videoUrl = (result.data as any).video?.url;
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
        durationInSeconds: 5,
        model: "fal-minimax",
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
