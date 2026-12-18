import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

/**
 * A sealed foil pack in deep ink navy with plain paper sticker slots behind
 * it. Sober collector palette (owner, 18 Dec 2026): navy, warm paper and a
 * single muted burnt-orange accent — no rainbow fan, no cartoon emblems, no
 * iridescent foil. The slots are printed album slots (numbers, dashed empty
 * outline, one spare badge), never invented sticker artwork. Decorative only.
 */
const navy = "#0e1a30";
const navyLight = "#1a2c4d";
const paperSheet = "#f0e7d3";
const paperBright = "#f8f2e4";
const paperLine = "#9c885c";
const ink = "#17233c";
const orange = "#b3551a";
const mintBg = "#dfe7dc";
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
        fill={state === "missing" ? "#6f6449" : ink}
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
            fill="#ead9c8"
            stroke="#7a3410"
            strokeWidth={1.2}
          />
          <SvgText
            x={x + w - 11}
            y={y + 5}
            fontSize={11}
            fontWeight="800"
            fill="#7a3410"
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
          stroke="rgba(240,231,211,0.28)"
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
        {/* Matte navy foil: two close stops, one quiet sheen. */}
        <LinearGradient id="foil" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={navyLight} />
          <Stop offset="1" stopColor={navy} />
        </LinearGradient>
        <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.09" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
      </Defs>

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

      {/* The sealed pack. */}
      <G rotation={-3} origin="180,215">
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
          fill="url(#foil)"
        />
        <Rect
          x={108}
          y={112}
          width={140}
          height={192}
          rx={8}
          fill="none"
          stroke="rgba(240,231,211,0.22)"
          strokeWidth={1}
        />
        <Crimp x={108} y={114} width={140} />
        <Crimp x={108} y={290} width={140} />
        <Line
          x1={108}
          y1={132}
          x2={248}
          y2={132}
          stroke="rgba(240,231,211,0.18)"
          strokeWidth={1}
        />
        <Line
          x1={108}
          y1={286}
          x2={248}
          y2={286}
          stroke="rgba(240,231,211,0.18)"
          strokeWidth={1}
        />
        <Polygon
          points="140,112 172,112 136,304 108,304 108,230"
          fill="url(#sheen)"
        />

        {/* Swap arrows in a burnt-orange disc: the one accent. */}
        <Circle cx={178} cy={172} r={27} fill={orange} />
        <Path
          d="M162 164h26l-7-7M194 180h-26l7 7"
          stroke={paperBright}
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />

        {/* Paper label band, printed like a pack front. */}
        <Rect x={108} y={222} width={140} height={42} fill={paperSheet} />
        <Rect x={108} y={222} width={140} height={3} fill={orange} />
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
    </Svg>
  );
}
