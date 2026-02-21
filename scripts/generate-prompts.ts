/**
 * generate-prompts.ts
 *
 * Uses Gemini Vision to generate emotional, photo-specific animation prompts.
 * Reads all photos from assets/photos/, sends each to Gemini 3.0 Flash,
 * and writes the results to assets/prompts.json.
 *
 * Usage: npx tsx scripts/generate-prompts.ts
 */

import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { type Part } from "@google/genai";
import { SUPPORTED_EXTENSIONS } from "./providers/types";

const PHOTOS_DIR = path.resolve("assets/photos");
const PROMPTS_PATH = path.resolve("assets/prompts.json");

const SYSTEM_PROMPT = `You are creating a video animation prompt for an old family photograph.
Describe a subtle, tender moment of love that could naturally emerge from this scene.
Focus on small intimate gestures: a gentle touch, a warm glance, a soft smile appearing,
someone leaning closer. The energy is love, nostalgia, tenderness.
Keep the movement subtle and realistic — this is a photograph coming gently to life,
not an action scene. One concise sentence, under 40 words.
Do not describe the scene — describe what HAPPENS NEXT as a moment of love.`;

async function main() {
  const { GoogleGenAI } = await import("@google/genai");

  if (!process.env.GOOGLE_API_KEY) {
    console.error("GOOGLE_API_KEY not set in .env");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });

  if (!fs.existsSync(PHOTOS_DIR)) {
    console.error(`No photos directory found at ${PHOTOS_DIR}`);
    process.exit(1);
  }

  const photos = fs
    .readdirSync(PHOTOS_DIR)
    .filter((f) => SUPPORTED_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();

  if (photos.length === 0) {
    console.error("No photos found in assets/photos/");
    process.exit(1);
  }

  // Load existing prompts to preserve them and only generate missing ones
  let existing: Record<string, string> = {};
  if (fs.existsSync(PROMPTS_PATH)) {
    existing = JSON.parse(fs.readFileSync(PROMPTS_PATH, "utf-8"));
  }

  const toGenerate = photos.filter((photo) => {
    const id = path.basename(photo, path.extname(photo));
    return !existing[id];
  });

  if (toGenerate.length === 0) {
    console.log(`All ${photos.length} photos already have prompts in prompts.json. Nothing to do.`);
    return;
  }

  console.log(`Generating prompts for ${toGenerate.length}/${photos.length} photos (${photos.length - toGenerate.length} already exist)...\n`);

  // Send all requests in parallel
  const results = await Promise.allSettled(
    toGenerate.map(async (photo) => {
      const id = path.basename(photo, path.extname(photo));
      const photoPath = path.join(PHOTOS_DIR, photo);
      const imageBuffer = fs.readFileSync(photoPath);
      const base64Image = imageBuffer.toString("base64");
      const ext = path.extname(photo).slice(1).replace("jpg", "jpeg");
      const mimeType = `image/${ext}`;

      const imagePart: Part = {
        inlineData: { data: base64Image, mimeType },
      };

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [imagePart, "Generate the animation prompt for this photograph."],
        config: {
          systemInstruction: SYSTEM_PROMPT,
        },
      });

      const prompt = response.text?.trim();
      if (!prompt) {
        throw new Error("Empty response from Gemini");
      }

      return { id, prompt };
    })
  );

  // Merge results into existing prompts
  const prompts = { ...existing };
  let generated = 0;
  let failed = 0;

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const photo = toGenerate[i];
    if (result.status === "fulfilled") {
      prompts[result.value.id] = result.value.prompt;
      generated++;
      console.log(`  ${result.value.id}:`);
      console.log(`    "${result.value.prompt}"\n`);
    } else {
      failed++;
      console.error(`  FAILED ${photo}: ${result.reason}\n`);
    }
  }

  fs.writeFileSync(PROMPTS_PATH, JSON.stringify(prompts, null, 2));
  console.log(`\nDone: ${generated} generated, ${failed} failed, ${Object.keys(prompts).length} total in prompts.json`);
  if (failed > 0) {
    console.log("Re-run to retry failed photos.");
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
