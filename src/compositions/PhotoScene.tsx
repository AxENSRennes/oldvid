import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

interface PhotoSceneProps {
  clipPath?: string;
  photoPath: string;
  id: string;
}

/**
 * Displays an AI-generated video clip if available,
 * otherwise falls back to Ken Burns (slow zoom + pan) on the still photo.
 */
export const PhotoScene: React.FC<PhotoSceneProps> = ({
  clipPath,
  photoPath,
  id,
}) => {
  if (clipPath) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
        <OffthreadVideo
          src={staticFile(clipPath)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    );
  }

  return <KenBurns photoPath={photoPath} id={id} />;
};

const KenBurns: React.FC<{ photoPath: string; id: string }> = ({
  photoPath,
  id,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // Deterministic variation per photo so each gets a slightly different motion
  const seed = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const zoomDirection = seed % 2 === 0 ? 1 : -1; // zoom in or out
  const panX = ((seed % 5) - 2) * 2; // -4 to 4 percent
  const panY = (((seed >> 2) % 5) - 2) * 1.5;

  const startScale = zoomDirection === 1 ? 1.0 : 1.15;
  const endScale = zoomDirection === 1 ? 1.15 : 1.0;

  const scale = interpolate(frame, [0, durationInFrames], [startScale, endScale], {
    extrapolateRight: "clamp",
  });

  const translateX = interpolate(frame, [0, durationInFrames], [0, panX], {
    extrapolateRight: "clamp",
  });
  const translateY = interpolate(frame, [0, durationInFrames], [0, panY], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a", overflow: "hidden" }}>
      <Img
        src={staticFile(photoPath)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale}) translate(${translateX}%, ${translateY}%)`,
        }}
      />
    </AbsoluteFill>
  );
};
