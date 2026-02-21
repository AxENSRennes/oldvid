/**
 * prepare-composition.ts
 *
 * Reads the manifest from generate-clips and produces src/video-config.json
 * that the Remotion composition uses at render time.
 *
 * Usage: npx tsx scripts/prepare-composition.ts [--title "..."] [--dedication "..."]
 */

import * as fs from "fs";
import * as path from "path";
import type { VideoConfig, PhotoInput } from "../src/lib/types";

const MANIFEST_PATH = path.resolve("assets/manifest.json");
const CONFIG_PATH = path.resolve("src/video-config.json");

interface ManifestEntry {
  id: string;
  originalPhoto: string;
  clipPath: string | null;
  durationInSeconds: number;
  model: string;
}

function parseArgs(): { title: string; dedication: string } {
  const args = process.argv.slice(2);
  let title = "Our Family Memories";
  let dedication = "For Mom & Dad — with love, always.";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--title" && args[i + 1]) {
      title = args[++i];
    }
    if (args[i] === "--dedication" && args[i + 1]) {
      dedication = args[++i];
    }
  }

  return { title, dedication };
}

function main() {
  const { title, dedication } = parseArgs();

  // Read manifest
  if (!fs.existsSync(MANIFEST_PATH)) {
    // No manifest — generate config from photos directory directly (Ken Burns only)
    const photosDir = path.resolve("assets/photos");
    if (!fs.existsSync(photosDir)) {
      console.log("No manifest or photos found. Writing empty config.");
      writeConfig({ title, dedication, photos: [] });
      return;
    }

    const photoFiles = fs
      .readdirSync(photosDir)
      .filter((f) =>
        [".jpg", ".jpeg", ".png", ".webp"].includes(
          path.extname(f).toLowerCase()
        )
      )
      .sort();

    if (photoFiles.length === 0) {
      console.log("No photos found. Writing empty config.");
      writeConfig({ title, dedication, photos: [] });
      return;
    }

    // Copy photos to public/ and create config with Ken Burns fallback
    const publicPhotos = path.resolve("public/photos");
    fs.mkdirSync(publicPhotos, { recursive: true });

    const photos: PhotoInput[] = photoFiles.map((f) => {
      const id = path.basename(f, path.extname(f));
      fs.copyFileSync(
        path.join(photosDir, f),
        path.join(publicPhotos, f)
      );
      return {
        id,
        originalPath: `photos/${f}`,
        durationInSeconds: 4,
      };
    });

    console.log(
      `No manifest found. Created config with ${photos.length} photos (Ken Burns only).`
    );
    writeConfig({ title, dedication, photos });
    return;
  }

  // Read manifest entries
  const manifest: ManifestEntry[] = JSON.parse(
    fs.readFileSync(MANIFEST_PATH, "utf-8")
  );

  const photos: PhotoInput[] = manifest.map((entry) => ({
    id: entry.id,
    originalPath: entry.originalPhoto,
    clipPath: entry.clipPath ?? undefined,
    durationInSeconds: entry.durationInSeconds,
  }));

  console.log(
    `Generated config with ${photos.length} photos (${photos.filter((p) => p.clipPath).length} with AI clips).`
  );
  writeConfig({ title, dedication, photos });
}

function writeConfig(opts: {
  title: string;
  dedication: string;
  photos: PhotoInput[];
}) {
  const config: VideoConfig = {
    title: opts.title,
    dedication: opts.dedication,
    photos: opts.photos,
    musicPath: fs.existsSync(path.resolve("public/music.mp3")) ? "music.mp3" : null,
    fps: 30,
    width: 1920,
    height: 1080,
  };

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  console.log(`Config written to ${CONFIG_PATH}`);

  // Summary
  const totalPhotoDuration = config.photos.reduce(
    (sum, p) => sum + p.durationInSeconds,
    0
  );
  const titleDuration = 4;
  const endDuration = 5;
  const transitions = (config.photos.length + 1) * 0.5;
  const totalDuration =
    titleDuration + totalPhotoDuration + endDuration - transitions;

  console.log(`\nVideo summary:`);
  console.log(`  Title: "${config.title}"`);
  console.log(`  Photos: ${config.photos.length}`);
  console.log(`  Estimated duration: ~${Math.round(totalDuration)}s`);
  console.log(`  Music: ${config.musicPath}`);
}

main();
