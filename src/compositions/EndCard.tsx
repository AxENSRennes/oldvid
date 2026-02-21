import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const EndCard: React.FC<{ dedication: string }> = ({ dedication }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 30, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp" }
  );
  const opacity = Math.min(fadeIn, fadeOut);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0a0a0a",
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      <p
        style={{
          color: "#f5f0e8",
          fontSize: 36,
          fontFamily: "Georgia, serif",
          fontStyle: "italic",
          fontWeight: 400,
          textAlign: "center",
          padding: "0 100px",
          lineHeight: 1.5,
        }}
      >
        {dedication}
      </p>
    </AbsoluteFill>
  );
};
