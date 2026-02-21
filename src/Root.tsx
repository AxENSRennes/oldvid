import { Composition } from "remotion";
import { MemoryVideo } from "./compositions/MemoryVideo";
import type { VideoConfig } from "./lib/types";
import defaultConfig from "./video-config.json";

const TITLE_DURATION_SEC = 4;
const END_DURATION_SEC = 5;
const TRANSITION_SEC = 0.5;

function calculateDuration(config: VideoConfig): number {
  const photoDuration = config.photos.reduce(
    (sum, p) => sum + p.durationInSeconds,
    0
  );
  const totalSec =
    TITLE_DURATION_SEC +
    END_DURATION_SEC +
    photoDuration -
    // Transitions overlap adjacent scenes
    (config.photos.length + 1) * TRANSITION_SEC;

  // Minimum 10 seconds (for empty/preview state)
  return Math.max(10, totalSec);
}

export const RemotionRoot: React.FC = () => {
  const config = defaultConfig as VideoConfig;
  const durationSec = calculateDuration(config);
  const durationInFrames = Math.round(durationSec * config.fps);

  return (
    <Composition
      id="MemoryVideo"
      component={MemoryVideo}
      defaultProps={{ config }}
      durationInFrames={durationInFrames}
      fps={config.fps}
      width={config.width}
      height={config.height}
    />
  );
};
