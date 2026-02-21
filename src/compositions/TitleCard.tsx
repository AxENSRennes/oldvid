import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

export const TitleCard: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0a0a0a",
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      <h1
        style={{
          color: "#f5f0e8",
          fontSize: 64,
          fontFamily: "Georgia, serif",
          fontWeight: 400,
          textAlign: "center",
          padding: "0 80px",
          lineHeight: 1.3,
        }}
      >
        {title}
      </h1>
    </AbsoluteFill>
  );
};
