import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

/**
 * An opened foil pack with stickers and a holographic card fanning out.
 * Original artwork: no third-party marks, players or logos. Decorative only.
 */
const faces = [
  { id: "mint", from: "#9df0cc", to: "#2fae7c" },
  { id: "coral", from: "#ffb59e", to: "#f0603f" },
  { id: "sky", from: "#b4ccff", to: "#4a74f5" },
  { id: "sun", from: "#ffe08a", to: "#f2a516" },
] as const;

function Emblem({ x, y, kind }: { x: number; y: number; kind: number }) {
  // Simple geometric badges: a star, a ball, a shield and a crown.
  const white = "rgba(255,255,255,0.92)";
  if (kind === 0)
    return (
      <Path
        d={`M${x} ${y - 15}l4.4 9 9.9 1.4-7.2 7 1.7 9.8L${x} ${y + 9.6}l-8.8 4.6 1.7-9.8-7.2-7 9.9-1.4z`}
        fill={white}
      />
    );
  if (kind === 1)
    return (
      <G>
        <Circle cx={x} cy={y} r={14} fill={white} />
        <Path
          d={`M${x} ${y - 6}l5.7 4.1-2.2 6.7h-7l-2.2-6.7z`}
          fill="rgba(10,20,36,0.75)"
        />
      </G>
    );
  if (kind === 2)
    return (
      <Path
        d={`M${x} ${y - 15}l13 5v8c0 8-5.6 13.6-13 17-7.4-3.4-13-9-13-17v-8z`}
        fill={white}
      />
    );
  return (
    <Path
      d={`M${x - 14} ${y + 9}l-2-17 9 7 7-12 7 12 9-7-2 17z`}
      fill={white}
    />
  );
}

function Sticker({
  x,
  y,
  rotation,
  face,
  kind,
}: {
  x: number;
  y: number;
  rotation: number;
  face: (typeof faces)[number];
  kind: number;
}) {
  const w = 78;
  const h = 104;
  return (
    <G rotation={rotation} origin={`${x + w / 2},${y + h}`}>
      <Rect
        x={x + 2}
        y={y + 6}
        width={w}
        height={h}
        rx={11}
        fill="rgba(0,0,0,0.35)"
      />
      <Rect x={x} y={y} width={w} height={h} rx={11} fill="#f7f9ff" />
      <Rect
        x={x + 5}
        y={y + 5}
        width={w - 10}
        height={h - 30}
        rx={8}
        fill={`url(#face-${face.id})`}
      />
      <Emblem x={x + w / 2} y={y + 5 + (h - 30) / 2} kind={kind} />
      <Polygon
        points={`${x + 18},${y + 5} ${x + 34},${y + 5} ${x + 14},${y + h - 25} ${x + 5},${y + h - 25} ${x + 5},${y + 30}`}
        fill="url(#shine)"
      />
      <Rect
        x={x + 10}
        y={y + h - 19}
        width={w - 30}
        height={6}
        rx={3}
        fill="#0a1424"
        opacity={0.7}
      />
      <Rect
        x={x + 10}
        y={y + h - 10}
        width={w - 46}
        height={4}
        rx={2}
        fill="#0a1424"
        opacity={0.35}
      />
    </G>
  );
}

function Sparkle({
  x,
  y,
  r,
  fill,
}: {
  x: number;
  y: number;
  r: number;
  fill: string;
}) {
  return (
    <Path
      d={`M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}z`}
      fill={fill}
    />
  );
}

export function PackScene({ width }: { width: number }) {
  const height = (width * 340) / 360;
  return (
    <Svg width={width} height={height} viewBox="0 -10 360 340">
      <Defs>
        <LinearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#dfe7ff" />
          <Stop offset="0.28" stopColor="#9db4ff" />
          <Stop offset="0.5" stopColor="#c9f5e6" />
          <Stop offset="0.72" stopColor="#e9d2ff" />
          <Stop offset="1" stopColor="#8aa3f5" />
        </LinearGradient>
        <LinearGradient id="foilDark" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5b6fb0" />
          <Stop offset="1" stopColor="#7f93d6" />
        </LinearGradient>
        <LinearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffd6f5" />
          <Stop offset="0.35" stopColor="#b8d4ff" />
          <Stop offset="0.65" stopColor="#c6ffe9" />
          <Stop offset="1" stopColor="#ffe8b0" />
        </LinearGradient>
        {faces.map((f) => (
          <LinearGradient
            key={f.id}
            id={`face-${f.id}`}
            x1="0"
            y1="0"
            x2="0.6"
            y2="1"
          >
            <Stop offset="0" stopColor={f.from} />
            <Stop offset="1" stopColor={f.to} />
          </LinearGradient>
        ))}
      </Defs>

      {/* Glow under the pack */}
      <Circle cx={190} cy={190} r={120} fill="#5b8cff" opacity={0.12} />

      {/* Holographic collectible card, behind the stickers */}
      <G rotation={-24} origin="150,250">
        <Rect
          x={88}
          y={70}
          width={104}
          height={146}
          rx={12}
          fill="url(#holo)"
        />
        <Rect
          x={96}
          y={78}
          width={88}
          height={104}
          rx={8}
          fill="rgba(10,20,36,0.16)"
        />
        <Sparkle x={140} y={128} r={22} fill="rgba(255,255,255,0.9)" />
        <Rect
          x={100}
          y={190}
          width={56}
          height={8}
          rx={4}
          fill="rgba(10,20,36,0.35)"
        />
        <Rect
          x={100}
          y={202}
          width={36}
          height={6}
          rx={3}
          fill="rgba(10,20,36,0.22)"
        />
        <Polygon
          points="120,70 150,70 104,216 88,216 88,150"
          fill="url(#shine)"
        />
      </G>

      {/* Stickers fanning out of the pack */}
      <Sticker x={132} y={44} rotation={-34} face={faces[0]} kind={0} />
      <Sticker x={156} y={18} rotation={-11} face={faces[1]} kind={1} />
      <Sticker x={184} y={24} rotation={13} face={faces[2]} kind={2} />
      <Sticker x={204} y={52} rotation={36} face={faces[3]} kind={3} />

      {/* The opened foil pack */}
      <G rotation={-6} origin="200,210">
        <Rect
          x={138}
          y={128}
          width={136}
          height={164}
          rx={14}
          fill="url(#foil)"
        />
        <Path
          d="M138 140 L138 128 Q138 118 148 118 L264 118 Q274 118 274 128 L274 140 L264 132 L252 140 L240 132 L228 140 L216 132 L204 140 L192 132 L180 140 L168 132 L156 140 L146 132 Z"
          fill="url(#foilDark)"
        />
        <Polygon
          points="168,128 198,128 160,292 138,292 138,240"
          fill="url(#shine)"
        />
        <Rect
          x={150}
          y={214}
          width={112}
          height={34}
          rx={9}
          fill="rgba(10,20,36,0.86)"
        />
        <SvgText
          x={206}
          y={236}
          fontSize={14}
          fontWeight="800"
          fill="#ffffff"
          textAnchor="middle"
          letterSpacing={2}
        >
          STICKERS
        </SvgText>
        <Circle cx={252} cy={170} r={18} fill="#0a1424" />
        <SvgText
          x={252}
          y={175}
          fontSize={14}
          fontWeight="800"
          fill="#7ee2b8"
          textAnchor="middle"
        >
          +5
        </SvgText>
      </G>

      <Sparkle x={86} y={60} r={9} fill="#ffffff" />
      <Sparkle x={316} y={96} r={7} fill="#ffc53d" />
      <Sparkle x={300} y={250} r={6} fill="#7ee2b8" />
      <Sparkle x={66} y={214} r={5} fill="#9db4ff" />
    </Svg>
  );
}
