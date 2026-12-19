import { useId } from "react";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

/** Decorative violet foil pack with numbered album slots. */
const paperSheet = "#fff4e4";
const paperBright = "#f5effa";
const paperLine = "#7d8a9d";
const ink = "#21143d";
const lilac = "#dac3ff";
const mintBg = "#ddefe5";
const mintEdge = "#3e7c5b";

/** One plain paper sticker slot: printed number, nothing else. */
function Slot({
  x,
  y,
  rotation,
  code,
  state,
}: {
  x: number;
  y: number;
  rotation: number;
  code: string;
  state: "have" | "missing" | "spare";
}) {
  const w = 82;
  const h = 112;
  return (
    <G rotation={rotation} origin={`${x + w / 2},${y + h}`}>
      <Rect
        x={x + 3}
        y={y + 7}
        width={w}
        height={h}
        rx={6}
        fill="rgba(0,0,0,0.4)"
      />
      <Rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        fill={state === "have" ? mintBg : paperBright}
        stroke={state === "have" ? mintEdge : paperLine}
        strokeWidth={1.4}
        strokeDasharray={state === "missing" ? "5 4" : undefined}
      />
      <SvgText
        x={x + w / 2}
        y={y + 34}
        fontSize={17}
        fontWeight="800"
        fill={state === "missing" ? "#5b6678" : ink}
        textAnchor="middle"
        letterSpacing={1}
      >
        {code}
      </SvgText>
      {/* Printed caption lines, like the text under a stuck-in sticker. */}
      <Rect
        x={x + 14}
        y={y + h - 30}
        width={w - 28}
        height={5}
        rx={2.5}
        fill={ink}
        opacity={state === "missing" ? 0.18 : 0.45}
      />
      <Rect
        x={x + 14}
        y={y + h - 19}
        width={w - 44}
        height={4}
        rx={2}
        fill={ink}
        opacity={state === "missing" ? 0.12 : 0.28}
      />
      {state === "spare" && (
        <G>
          <Rect
            x={x + w - 26}
            y={y - 8}
            width={30}
            height={18}
            rx={4}
            fill="#efe5ff"
            stroke="#62249c"
            strokeWidth={1.2}
          />
          <SvgText
            x={x + w - 11}
            y={y + 5}
            fontSize={11}
            fontWeight="800"
            fill="#62249c"
            textAnchor="middle"
          >
            +1
          </SvgText>
        </G>
      )}
    </G>
  );
}

/** Crimped foil edge: a band of short vertical seals. */
function Crimp({ x, y, width }: { x: number; y: number; width: number }) {
  const seals = Math.floor(width / 9);
  return (
    <G>
      {Array.from({ length: seals }, (_, i) => (
        <Line
          key={i}
          x1={x + 5 + i * 9}
          y1={y}
          x2={x + 5 + i * 9}
          y2={y + 12}
          stroke="rgba(244,246,249,0.28)"
          strokeWidth={2}
        />
      ))}
    </G>
  );
}

export function PackScene({ width }: { width: number }) {
  const height = (width * 340) / 360;
  return (
    <Svg width={width} height={height} viewBox="0 -10 360 340">
      <Defs>
        <RadialGradient id="packGlow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#9851eb" stopOpacity={0.38} />
          <Stop offset="1" stopColor="#9851eb" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={180} cy={160} rx={180} ry={170} fill="url(#packGlow)" />

      {/* Ground shadow, like a pack lying on the table. */}
      <Ellipse
        cx={185}
        cy={312}
        rx={118}
        ry={13}
        fill="#000000"
        opacity={0.35}
      />

      {/* Plain paper slots behind the pack, barely fanned. */}
      <Slot x={58} y={52} rotation={-13} code="035" state="have" />
      <Slot x={222} y={52} rotation={13} code="039" state="spare" />
      <Slot x={140} y={30} rotation={-2} code="037" state="missing" />

      <FoilPack />
    </Svg>
  );
}

// Keep in step with scripts/mark-svg.mjs, which draws the favicon from this.
export function PackMark({ size = 46 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="68 98 220 220"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <FoilPack small />
    </Svg>
  );
}

function FoilPack({ small = false }: { small?: boolean }) {
  const id = useId().replace(/:/g, "");
  const foil = "foil" + id,
    sheen = "sheen" + id;
  return (
    <G>
      <Defs>
        {" "}
        <LinearGradient id={foil} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#9b62cf" />
          <Stop offset="0.35" stopColor="#542981" />
          <Stop offset="0.7" stopColor="#271540" />
          <Stop offset="1" stopColor="#aa306b" />
        </LinearGradient>
        <LinearGradient id={sheen} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.09" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <G rotation={small ? -7 : -3} origin="180,215">
        <Rect
          x={112}
          y={118}
          width={140}
          height={192}
          rx={8}
          fill="rgba(0,0,0,0.45)"
        />
        <Rect
          x={108}
          y={112}
          width={140}
          height={192}
          rx={8}
          fill={`url(#${foil})`}
        />
        <Rect
          x={108}
          y={112}
          width={140}
          height={192}
          rx={8}
          fill="none"
          stroke={small ? "#b894ea" : "rgba(244,246,249,0.22)"}
          strokeWidth={small ? 5 : 1}
        />
        <Crimp x={108} y={114} width={140} />
        <Crimp x={108} y={290} width={140} />
        <Line
          x1={108}
          y1={132}
          x2={248}
          y2={132}
          stroke="rgba(244,246,249,0.18)"
          strokeWidth={1}
        />
        <Line
          x1={108}
          y1={286}
          x2={248}
          y2={286}
          stroke="rgba(244,246,249,0.18)"
          strokeWidth={1}
        />
        <Polygon
          points="140,112 172,112 136,304 108,304 108,230"
          fill={`url(#${sheen})`}
        />
        <Path
          d="M108 185 Q128 224 248 145 L248 158 Q150 234 108 206Z"
          fill="#db75cf"
          opacity={0.38}
        />
        {/* Swap arrows in a lilac disc. */}
        <G scale={small ? 1.45 : 1} origin="178,172">
          <Circle cx={178} cy={172} r={27} fill={lilac} />
          <Path
            d="M162 164h26l-7-7M194 180h-26l7 7"
            stroke="#361653"
            strokeWidth={small ? 5 : 3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </G>{" "}
        {/* Paper label band, printed like a pack front. */}
        <Rect x={108} y={222} width={140} height={42} fill={paperSheet} />
        <Rect x={108} y={222} width={140} height={3} fill={lilac} />
        <SvgText
          x={178}
          y={250}
          fontSize={16}
          fontWeight="800"
          fill={ink}
          textAnchor="middle"
          letterSpacing={4}
        >
          STICKERS
        </SvgText>
      </G>
    </G>
  );
}
