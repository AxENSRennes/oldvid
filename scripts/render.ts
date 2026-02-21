import { execSync } from "child_process";

const now = new Date();
const timestamp = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, "0"),
  String(now.getDate()).padStart(2, "0"),
].join("-") + "-" + [
  String(now.getHours()).padStart(2, "0"),
  String(now.getMinutes()).padStart(2, "0"),
  String(now.getSeconds()).padStart(2, "0"),
].join("");

const outPath = `out/memory-video-${timestamp}.mp4`;

console.log(`Rendering to ${outPath}...`);
execSync(
  `remotion render src/index.ts MemoryVideo ${outPath} --codec=h264 --crf=18`,
  { stdio: "inherit" },
);
console.log(`Done: ${outPath}`);
