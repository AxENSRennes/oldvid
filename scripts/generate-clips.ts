/**
 * generate-clips.ts
 *
 * Entry point for video clip generation. Delegates to a provider (veo or fal)
 * for the actual generation, then writes the manifest and copies assets.
 *
 * Usage: npx tsx scripts/generate-clips.ts [--provider veo|fal]
 *   --provider  Choose video provider (default: veo)
 */

import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { ManifestEntry, SUPPORTED_EXTENSIONS } from "./providers/types";
import { generateClipsVeo } from "./providers/veo";
import { generateClipsFal } from "./providers/fal";

const PHOTOS_DIR = path.resolve("assets/photos");
const CLIPS_DIR = path.resolve("assets/clips");
const MANIFEST_PATH = path.resolve("assets/manifest.json");

function getPhotos(): string[] {
  if (!fs.existsSync(PHOTOS_DIR)) {
    console.error(`No photos directory found at ${PHOTOS_DIR}`);
    console.error("Please add photos to assets/photos/ first.");
    process.exit(1);
  }

  const files = fs
    .readdirSync(PHOTOS_DIR)
    .filter((f) => SUPPORTED_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();

  if (files.length === 0) {
    console.error("No photos found in assets/photos/");
    process.exit(1);
  }

  return files;
}

function parseProvider(): "veo" | "fal" {
  const idx = process.argv.indexOf("--provider");
  if (idx === -1) return "veo";

  const value = process.argv[idx + 1];
  if (value === "veo" || value === "fal") return value;

  console.error(`Unknown provider "${value}". Use "veo" or "fal".`);
  process.exit(1);
}

async function main() {
  const provider = parseProvider();

  // Ensure output directory exists
  fs.mkdirSync(CLIPS_DIR, { recursive: true });

  const photos = getPhotos();
  console.log(
    `Found ${photos.length} photos. Generating clips with ${provider}...\n`
  );

  const manifest: ManifestEntry[] =
    provider === "veo"
      ? await generateClipsVeo(photos)
      : await generateClipsFal(photos);

  // Write manifest
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest written to ${MANIFEST_PATH}`);

  // Copy clips and photos to public/ for Remotion staticFile()
  const publicClips = path.resolve("public/clips");
  const publicPhotos = path.resolve("public/photos");
  fs.mkdirSync(publicClips, { recursive: true });
  fs.mkdirSync(publicPhotos, { recursive: true });

  for (const entry of manifest) {
    // Copy photo
    const srcPhoto = path.resolve("assets", entry.originalPhoto);
    const destPhoto = path.join(publicPhotos, path.basename(entry.originalPhoto));
    fs.copyFileSync(srcPhoto, destPhoto);

    // Copy clip if it exists
    if (entry.clipPath) {
      const srcClip = path.resolve("assets", entry.clipPath);
      const destClip = path.join(publicClips, path.basename(entry.clipPath));
      if (fs.existsSync(srcClip)) {
        fs.copyFileSync(srcClip, destClip);
      }
    }
  }

  console.log("Copied assets to public/ for Remotion.");

  const successCount = manifest.filter((e) => e.clipPath !== null).length;
  console.log(
    `\nSummary: ${successCount}/${photos.length} clips generated successfully.`
  );
  if (successCount < photos.length) {
    console.log(
      `${photos.length - successCount} photo(s) will use Ken Burns fallback.`
    );
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
