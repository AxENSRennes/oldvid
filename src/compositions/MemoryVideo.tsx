import { AbsoluteFill, interpolate, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import type { VideoConfig } from "../lib/types";
import { TitleCard } from "./TitleCard";
import { EndCard } from "./EndCard";
import { PhotoScene } from "./PhotoScene";

const TRANSITION_FRAMES = 15; // ~0.5s at 30fps
const TITLE_DURATION_SEC = 4;
const END_DURATION_SEC = 5;

export const MemoryVideo: React.FC<{ config: VideoConfig }> = ({ config }) => {
  const { fps, durationInFrames } = useVideoConfig();

  const titleFrames = TITLE_DURATION_SEC * fps;
  const endFrames = END_DURATION_SEC * fps;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Background music with fade in/out */}
      {config.musicPath && (
        <Audio
          src={staticFile(config.musicPath)}
          volume={(f) => {
            const fadeIn = interpolate(f, [0, fps * 2], [0, 0.6], {
              extrapolateRight: "clamp",
            });
            const fadeOut = interpolate(
              f,
              [durationInFrames - fps * 3, durationInFrames],
              [0.6, 0],
              { extrapolateLeft: "clamp" }
            );
            return Math.min(fadeIn, fadeOut);
          }}
        />
      )}

      <TransitionSeries>
        {/* Title card */}
        <TransitionSeries.Sequence durationInFrames={titleFrames}>
          <TitleCard title={config.title} />
        </TransitionSeries.Sequence>

        {/* Photo scenes */}
        {config.photos.map((photo) => {
          const photoDurationFrames = Math.round(photo.durationInSeconds * fps);
          return [
            <TransitionSeries.Transition
              key={`t-${photo.id}`}
              presentation={fade()}
              timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
            />,
            <TransitionSeries.Sequence
              key={`s-${photo.id}`}
              durationInFrames={photoDurationFrames}
            >
              <PhotoScene
                clipPath={photo.clipPath}
                photoPath={photo.originalPath}
                id={photo.id}
              />
            </TransitionSeries.Sequence>,
          ];
        })}

        {/* End card */}
        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />
        <TransitionSeries.Sequence durationInFrames={endFrames}>
          <EndCard dedication={config.dedication} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
